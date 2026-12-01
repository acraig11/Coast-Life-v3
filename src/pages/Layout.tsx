import { Outlet } from "react-router-dom";
import "./layout.css";
import Navbar from "../components/Navbar";
import ChatWidget from "../components/ChatWidget";
export default function Layout() {
  return (
    <div className="site-layout">
      <Navbar />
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
