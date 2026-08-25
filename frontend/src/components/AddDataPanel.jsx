import { useMemo, useState } from "react";
import { LAYER_TYPES } from "../data/catalog.js";
import {
  describeGeoJsonCrs,
  featuresFromGeoJson,
  guessAreaIdFromFilename,
  guessAreaIdFromGeoJson,
  guessAreaNameFromGeoJson,
  guessLayerFromFilename,
  isGenericAreaToken,
  MAP_DATA_CRS,
  readGeoJsonFile,
  SOURCE_CRS_OPTIONS,
} from "../utils/geo.js";

async function readGeoJsonMetadata(file) {
  const text = await file.text();
  return JSON.parse(text);
}

function resolveAreaIdentity(entries, shortCode, fullName) {
  let id = shortCode.trim().toUpperCase();
  let name = fullName.trim();

  for (const entry of entries) {
    const fromPropsId = guessAreaIdFromGeoJson(entry.data);
    const fromPropsName = guessAreaNameFromGeoJson(entry.data, fromPropsId || id);
    if (!id || isGenericAreaToken(id)) {
      id = fromPropsId || guessAreaIdFromFilename(entry.file.name) || id;
    }
    if (!name || isGenericAreaToken(name)) {
      name = fromPropsName || name;
    }
  }

  id = (id || guessAreaIdFromFilename(entries[0]?.file.name) || "").toUpperCase();
  name = name || guessAreaNameFromGeoJson(entries[0]?.data, id) || id;

  return { id, name };
}

export default function AddDataPanel({ catalog, onAddArea }) {
  const [shortCode, setShortCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [pickedFiles, setPickedFiles] = useState([]);
  const [sourceCrsChoice, setSourceCrsChoice] = useState("as-is");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const codeTaken = useMemo(
    () => catalog.some((area) => area.id === shortCode.trim().toUpperCase()),
    [catalog, shortCode]
  );

  const crsPreview = useMemo(() => {
    const withData = pickedFiles.find((entry) => entry.data);
    if (!withData?.data) return null;
    return describeGeoJsonCrs(withData.data);
  }, [pickedFiles]);

  const onFilesSelected = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    setError("");
    setStatus("");
    setSourceCrsChoice("as-is");

    const nextFiles = files.map((file) => ({
      file,
      layerId: guessLayerFromFilename(file.name) || "aoi",
      data: null,
    }));

    setPickedFiles(nextFiles);

    try {
      const previews = await Promise.all(
        nextFiles.map(async (entry) => ({
          ...entry,
          data: await readGeoJsonMetadata(entry.file),
        }))
      );
      setPickedFiles(previews);

      const { id, name } = resolveAreaIdentity(previews, "", "");
      setShortCode(id);
      setFullName(name);
    } catch {
      const id = guessAreaIdFromFilename(files[0].name);
      setShortCode(id);
      setFullName("");
    }
  };

  const setFileLayer = (index, layerId) => {
    setPickedFiles((current) =>
      current.map((entry, i) => (i === index ? { ...entry, layerId } : entry))
    );
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setStatus("");

    if (!pickedFiles.length) {
      setError("Choose one or more GeoJSON files first.");
      return;
    }

    setBusy(true);
    try {
      const forced = sourceCrsChoice || "as-is";
      const loaded = [];
      const crsNotes = [];

      for (const entry of pickedFiles) {
        const result = await readGeoJsonFile(entry.file, forced);
        loaded.push({
          ...entry,
          data: result.data,
          sourceCrs: result.fromEpsg,
          reprojected: result.reprojected,
        });
        crsNotes.push(
          result.reprojected
            ? `reprojected ${result.fromEpsg} -> ${MAP_DATA_CRS}`
            : "coords unchanged"
        );
      }

      const { id, name } = resolveAreaIdentity(loaded, shortCode, fullName);
      if (!id || isGenericAreaToken(id)) {
        setError("Enter an area code (e.g. ISLD). Could not detect it from the files.");
        return;
      }
      if (!name || isGenericAreaToken(name)) {
        setError("Enter the full area name (e.g. Islamabad).");
        return;
      }

      const layers = { aoi: [], buildings: [], solar: [] };
      let sourceCrs = MAP_DATA_CRS;

      for (const entry of loaded) {
        sourceCrs = entry.sourceCrs || sourceCrs;
        layers[entry.layerId] = [
          ...layers[entry.layerId],
          ...featuresFromGeoJson(entry.data, id, name, entry.layerId),
        ];
      }

      onAddArea({ id, name, layers, sourceCrs });
      setStatus(`Added ${name} (${id}). ${[...new Set(crsNotes)].join("; ")}`);
      setShortCode("");
      setFullName("");
      setPickedFiles([]);
      setSourceCrsChoice("as-is");
    } catch (err) {
      setError(err.message || "Could not read GeoJSON.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="add-data-panel">
      <form className="add-data-form" onSubmit={onSubmit}>
        <p className="add-data-note">
          Coordinates are kept as-is by default. Summary uses area attributes only and does not
          move geometries. Pick a unique area code for each site.
        </p>

        <label className="upload-drop">
          <input
            type="file"
            accept=".geojson,.json,application/geo+json,application/json"
            multiple
            onChange={(event) => onFilesSelected(event.target.files)}
          />
          <span className="upload-drop-title">Choose GeoJSON files</span>
          <span className="upload-drop-hint">.geojson / .json, one or more files</span>
        </label>

        {pickedFiles.length ? (
          <ul className="upload-file-list">
            {pickedFiles.map((entry, index) => (
              <li key={`${entry.file.name}-${index}`}>
                <span className="upload-file-name" title={entry.file.name}>
                  {entry.file.name}
                </span>
                <select
                  className="hx-select"
                  value={entry.layerId}
                  onChange={(event) => setFileLayer(index, event.target.value)}
                  aria-label={`Layer for ${entry.file.name}`}
                >
                  {LAYER_TYPES.map((layer) => (
                    <option key={layer.id} value={layer.id}>
                      {layer.label}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        ) : null}

        {pickedFiles.length ? (
          <>
            <label className="field field-compact">
              <span>Coordinate handling</span>
              <select
                className="hx-select"
                value={sourceCrsChoice}
                onChange={(event) => setSourceCrsChoice(event.target.value)}
              >
                {SOURCE_CRS_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            {crsPreview?.sample ? (
              <p className="crs-preview">
                File sample{" "}
                <strong>
                  [{crsPreview.sample[0].toFixed(5)}, {crsPreview.sample[1].toFixed(5)}]
                </strong>
                {sourceCrsChoice === "as-is" || sourceCrsChoice === MAP_DATA_CRS
                  ? " (no transform)"
                  : ` (reproject from ${sourceCrsChoice})`}
              </p>
            ) : null}

            <label className="field field-compact">
              <span>Area code</span>
              <input
                value={shortCode}
                onChange={(event) => setShortCode(event.target.value.toUpperCase())}
                placeholder="e.g. ISLD"
                maxLength={12}
                required
              />
            </label>
            <label className="field field-compact">
              <span>Full name</span>
              <input
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="e.g. Islamabad"
                required
              />
            </label>
            {codeTaken ? (
              <p className="form-hint warn">
                Code already exists. Matching layer types on that area will be replaced.
              </p>
            ) : null}
          </>
        ) : null}

        {error ? <p className="form-error">{error}</p> : null}
        {status ? <p className="form-success">{status}</p> : null}

        <button type="submit" className="add-data-submit" disabled={busy || !pickedFiles.length}>
          {busy ? "Adding..." : "Add to map"}
        </button>
      </form>
    </section>
  );
}
