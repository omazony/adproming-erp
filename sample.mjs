// ASCII only so that string offsets equal byte offsets.
export function sample(receipt = 0) {
  const stream = receipt
    ? "BT /F 20 Tf 50 730 Td (DEMO | Parking " +
      Number(receipt) +
      ") Tj 0 -48 Td /F 14 Tf (45,50 EUR | Testni racun bez pravne vaznosti.) Tj ET"
    : "BT /F 20 Tf 50 730 Td (AD Proming | DEMO) Tj 0 -48 Td /F 14 Tf (Testni prilog bez pravne vaznosti.) Tj ET";
  const parts = [
    "/Type /Catalog /Pages 2 0 R",
    "/Type /Pages /Kids [3 0 R] /Count 1",
    "/Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R",
    "/Type /Font /Subtype /Type1 /BaseFont /Helvetica",
    "/Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let doc = "%PDF-1.4\n",
    xref = "xref\n0 6\n0000000000 65535 f \n";
  parts.forEach((part, i) => {
    xref += String(doc.length).padStart(10, "0") + " 00000 n \n";
    doc += i + 1 + " 0 obj\n<< " + part + (i === 4 ? "" : " >>") + "\nendobj\n";
  });
  return Buffer.from(
    doc +
      xref +
      "trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n" +
      doc.length +
      "\n%%EOF\n",
  );
}
