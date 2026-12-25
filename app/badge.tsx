export function AssetBadge({ status, text }: { status: string; text: string }) {
  return (
    <em
      className={
        "assetBadge " +
        (status === "U upotrebi"
          ? "inUse"
          : status === "Slobodno"
            ? "free"
            : "offline")
      }
    >
      {text}
    </em>
  );
}
