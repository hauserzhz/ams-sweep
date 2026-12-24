// The single source of capacity limits. Every limit is a positive integer.
// Kept as one plain JS module (no JSON import / loader layer): the values
// ship with the package and change in this file only.
export default {
  max_listed: 100,
  template_warn_bytes: 10240,
  template_max_bytes: 102400,
  max_walk: 128,
}
