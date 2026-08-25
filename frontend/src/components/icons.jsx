function strokeIcon(path, extra = null) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {path}
      {extra}
    </svg>
  );
}

export function IconCheck() {
  return strokeIcon(<path d="m6.2 12.2 4 4 7.6-8" />);
}

export function IconFilter() {
  return strokeIcon(
    <>
      <path d="M4 6h16" />
      <path d="M7 12h10" />
      <path d="M10 18h4" />
    </>
  );
}

export function IconPanorama() {
  return strokeIcon(
    <>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M4.4 12h15.2" />
      <path d="M12 3.8c2.4 2.4 3.6 5.2 3.6 8.2s-1.2 5.8-3.6 8.2" />
      <path d="M12 3.8C9.6 6.2 8.4 9 8.4 12s1.2 5.8 3.6 8.2" />
    </>
  );
}

export function IconChevronLeft() {
  return strokeIcon(<path d="m14.5 6.5-5 5.5 5 5.5" />);
}

export function IconChevronRight() {
  return strokeIcon(<path d="m9.5 6.5 5 5.5-5 5.5" />);
}

export function IconPlus() {
  return strokeIcon(
    <>
      <path d="M12 7v10" />
      <path d="M7 12h10" />
    </>
  );
}

export function IconTrash() {
  return strokeIcon(
    <>
      <path d="M4 7h16" />
      <path d="M9 7V5h6v2" />
      <path d="M7 7l1 13h8l1-13" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </>
  );
}

export function IconLabels() {
  return strokeIcon(
    <>
      <path d="M5 8h14" />
      <path d="M5 12h9" />
      <path d="M5 16h12" />
      <path d="M17 11v6" />
      <path d="M14 14h6" />
    </>
  );
}

export function IconNoLabels() {
  return strokeIcon(
    <>
      <path d="M5 8h14" />
      <path d="M5 12h9" />
      <path d="M5 16h12" />
      <path d="m15.5 10.5 4 4" />
      <path d="m19.5 10.5-4 4" />
    </>
  );
}
