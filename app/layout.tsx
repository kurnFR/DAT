import "./globals.css";
import "./dashboard.css";
export const metadata = {
  title: "DAT · Kotak masuk proposal",
  description: "Ruang verifikasi proposal sintetis",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
