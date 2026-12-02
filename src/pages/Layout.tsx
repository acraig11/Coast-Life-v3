import { Capacitor } from "@capacitor/core";
import { Outlet } from "react-router-dom";
import "./layout.css";
import Navbar from "../components/Navbar";
import ChatWidget from "../components/ChatWidget";
export default function Layout() {
  const isIOS = Capacitor.getPlatform() === "ios";

  return (
    <div className={isIOS ? "site-layout site-layout--ios" : "site-layout"}>
      <Navbar isIOS={isIOS} />
      <main>
        <Outlet />
        <ChatWidget />
      </main>

      <footer className="site-footer">
        <p>© 2026 Coast Life LLC</p>
      </footer>
    </div>
  );
}
