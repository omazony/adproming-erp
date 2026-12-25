const format = new Intl.NumberFormat("de-DE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const eur = (amount: number | string | undefined) =>
  amount === undefined || amount === ""
    ? "—"
    : format.format(Number(amount)) + " €";
