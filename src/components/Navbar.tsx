import { Link, NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { getCurrentUser, signOut } from "aws-amplify/auth";
import { Hub } from "aws-amplify/utils";
import { generateClient } from "aws-amplify/data";
import type { Schema } from "../../amplify/data/resource";
import "./navbar.css";
const client = generateClient<Schema>();

const MODERATOR_USER_ID =
  "14588428-20f1-706f-f6d7-308f21156444";

function Navbar() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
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
          setIsModerator(false);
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
      setIsModerator(moderator);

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
      setIsModerator(false);
      setIsOwner(false);
    } finally {
      setIsCheckingAuth(false);
    }
  }

  async function handleLogout() {
    try {
      await signOut();
      setLoggedIn(false);
      setIsModerator(false);
      setIsOwner(false);
      navigate("/");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  return (
    <header className="coast-header">
      <div className="coast-header__inner">
        <Link className="coast-header__logo" to="/" aria-label="Coast Life home">
          <img src="/images/logo2.png" alt="Coast Life" width="280" height="70" />
        </Link>

        <nav className="coast-header__nav" aria-label="Main navigation">
          <NavLink className="nav-link" to="/" end>
            Home
          </NavLink>

          <NavLink className="nav-link" to="/contact">
            Contact
          </NavLink>

          <NavLink className="nav-link" to="/booking">
            Experiences
          </NavLink>

          <NavLink className="nav-link" to="/freeMerchandise">
            Free Merchandise
          </NavLink>

          {!isCheckingAuth && loggedIn && (
            <Link className="nav-link" to="/user">
              User Dashboard
            </Link>
          )}

          {!isCheckingAuth && loggedIn && isOwner && (
            <Link className="nav-link" to="/owner">
              {isModerator ? "Moderator Dashboard" : "Experience-Owner Dashboard"}
            </Link>
          )}

          {!isCheckingAuth &&
            (loggedIn ? (
              <Link
                className="nav-link"
                to="/"
                onClick={async (event) => {
                  event.preventDefault();
                  await handleLogout();
                }}
              >
                Logout
              </Link>
            ) : (
              <Link className="nav-link" to="/login">
                Login
              </Link>
            ))}
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
