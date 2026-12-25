import "leaflet/dist/leaflet.css";
import "./style.css";
export const metadata = { title: "AD Proming | ERP • DEMO" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bs">
      <body>{children}</body>
    </html>
  );
}
