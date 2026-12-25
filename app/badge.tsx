const tones: Record<string, string> = {
  Aktivan: "green",
  Aktivno: "green",
  Neaktivan: "gray",
  "U pripremi": "yellow",
  Završen: "teal",
  Obustavljen: "red",
  "Na čekanju": "yellow",
  Odobreno: "green",
  Odbijeno: "red",
  Poništeno: "gray",
  Stornirano: "gray",
  Plaćeno: "green",
  Dospjelo: "red",
  Neplaćeno: "red",
  "Djelimično plaćeno": "orange",
  Isplaćeno: "green",
  Neisplaćeno: "red",
  Djelimično: "orange",
  Važeći: "green",
  Istekao: "red",
  "Bez datuma": "gray",
  "Ističe do 30 dana": "orange",
  "Ističe za 31–60 dana": "yellow",
  "Ističe za 61–90 dana": "blue",
  Prijava: "blue",
  Razgovor: "violet",
  Ponuda: "yellow",
  Primljen: "green",
  Odbijen: "red",
  Otvoreno: "blue",
  "U toku": "violet",
  Završeno: "green",
  "U upotrebi": "green",
  Slobodno: "yellow",
  "Van upotrebe": "red",
  "Na servisu": "orange",
  Otpisano: "gray",
};
type Props = { status: string; text?: string; asset?: boolean };
export function StatusBadge({ status, text, asset }: Props) {
  const tone = Object.hasOwn(tones, status) ? tones[status] : "gray";
  return (
    <span
      className={"statusBadge" + (asset ? " assetBadge" : "")}
      data-tone={tone}
      data-status={status}
    >
      {text || status || "—"}
    </span>
  );
}
export function AssetBadge(props: Props) {
  return <StatusBadge {...props} asset />;
}
