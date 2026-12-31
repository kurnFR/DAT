import { demoPickerEnabled } from "../lib/demo-mode";
import { connection } from "next/server";
import { EnvironmentProvider } from "../components/environment";
import "./globals.css";
import "./dashboard.css";
import "./standalone.css";
import "./guide.css";
import "./demo.css";
import "./review.css";
import "./interface.css";
import "./shell.css";
import "./director.css";
import "./v2.css";
import "./themes.css";
import "./cakrawala.css";
import "./annotations.css";
export const metadata = {
  title: "DAT · Kotak masuk proposal",
  description: "Ruang verifikasi proposal",
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const standalone = process.env.DAT_TARGET === "standalone";
  return (
    <html lang="id">
      <body data-dat-mode={standalone ? "standalone" : "synthetic"}>
        <EnvironmentProvider
          standalone={standalone}
          demoPicker={demoPickerEnabled()}
        >
          {children}
        </EnvironmentProvider>
      </body>
    </html>
  );
}
