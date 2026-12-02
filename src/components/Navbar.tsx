import { Link, NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { FaCompass, FaEnvelope, FaGift, FaHome, FaUser } from "react-icons/fa";
import { getCurrentUser, signOut } from "aws-amplify/auth";
import { Hub } from "aws-amplify/utils";
import { generateClient } from "aws-amplify/data";
import type { Schema } from "../../amplify/data/resource";
import "./navbar.css";
const client = generateClient<Schema>();

const MODERATOR_USER_ID =
  "14588428-20f1-706f-f6d7-308f21156444";

function Navbar({ isIOS }: { isIOS: boolean }) {
  const [loggedIn, setLoggedIn] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  const navigate = useNavigate();

  useEffect(() => {
    void checkLogin();

    const stopListening = Hub.listen("auth", ({ payload }) => {
      //console.log("Navbar auth event:", payload.event);

      switch (payload.event) {
        case "signedIn":
          void checkLogin();
          break;

        case "signedOut":
          setLoggedIn(false);
          setIsOwner(false);
          setIsCheckingAuth(false);
          break;
      }
    });

    return () => stopListening();
  }, []);

  async function checkLogin() {
    try {
      setIsCheckingAuth(true);

      const currentUser = await getCurrentUser();

      setLoggedIn(true);

      const moderator = currentUser.userId === MODERATOR_USER_ID;

      if (moderator) {
        setIsOwner(true);
        return;
      }

      const [ownerProfileResult, ownerRequestResult] =
        await Promise.all([
          client.models.ExperienceOwnerProfile.list({
            filter: {
              userId: { eq: currentUser.userId },
            },
          }),
          client.models.OwnerAccessRequest.list({
            filter: {
              applicantUserId: { eq: currentUser.userId },
            },
          }),
        ]);

      const latestRequest =
        [...ownerRequestResult.data].sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() -
            new Date(a.updatedAt).getTime(),
        )[0] ?? null;

      setIsOwner(
        ownerProfileResult.data.length > 0 ||
          latestRequest?.status === "APPROVED",
      );
    } catch {
      setLoggedIn(false);
      setIsOwner(false);
    } finally {
      setIsCheckingAuth(false);
    }
  }

  async function handleLogout() {
    try {
      await signOut();
      setLoggedIn(false);
      setIsOwner(false);
      navigate("/");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  const logoutButton = !isCheckingAuth && loggedIn && (
    <button
      className="nav-link coast-header__logout"
      type="button"
      onClick={handleLogout}
    >
      Logout
    </button>
  );

  return (
    <header className="coast-header">
      <div className="coast-header__inner">
        <Link className="coast-header__logo" to="/" aria-label="Coast Life home">
          <img src="/images/logo2.png" alt="Coast Life" width="280" height="70" />
        </Link>

        <nav className="coast-header__nav" aria-label="Main navigation">
          <NavLink className="nav-link" to="/" end>
            {isIOS && <FaHome aria-hidden="true" />}
            Home
          </NavLink>

          <NavLink className="nav-link" to="/contact">
            {isIOS && <FaEnvelope aria-hidden="true" />}
            Contact
          </NavLink>

          <NavLink className="nav-link" to="/booking">
            {isIOS && <FaCompass aria-hidden="true" />}
            Experiences
          </NavLink>

          <NavLink className="nav-link" to="/freeMerchandise">
            {isIOS && <FaGift aria-hidden="true" />}
            {isIOS ? "Merch" : "Free Merchandise"}
          </NavLink>

          {!isCheckingAuth && (
            <NavLink
              className="nav-link"
              to={loggedIn ? (isOwner ? "/owner" : "/user") : "/login"}
            >
              {isIOS && <FaUser aria-hidden="true" />}
              {loggedIn ? "Profile" : "Login"}
            </NavLink>
          )}

          {!isIOS && logoutButton}
        </nav>

        {isIOS && logoutButton}
      </div>
    </header>
  );
}

export default Navbar;
