import { Link, NavLink, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { FaChevronDown, FaCompass, FaEnvelope, FaGift, FaHome, FaUser } from "react-icons/fa";
import { getCurrentUser, signOut, type AuthUser } from "aws-amplify/auth";
import { Hub } from "aws-amplify/utils";
import { generateClient } from "aws-amplify/data";
import type { Schema } from "../../amplify/data/resource";
import "./navbar.css";
const client = generateClient<Schema>();

const MODERATOR_USER_ID =
  "14588428-20f1-706f-f6d7-308f21156444";

async function loadFirstName(user: AuthUser) {
  const byUser = await client.models.UserProfile.list({
    filter: { userId: { eq: user.userId } },
    selectionSet: ["firstName", "updatedAt"] as const,
  });
  if (byUser.errors?.length) return "";

  const latestFirstName = (
    profiles: ReadonlyArray<{ firstName?: string | null; updatedAt: string }>,
  ) => profiles
    .filter((profile) => profile.firstName?.trim())
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.firstName?.trim() ?? "";

  const firstName = latestFirstName(byUser.data);
  const email = user.signInDetails?.loginId?.trim().toLowerCase();
  if (firstName || !email) return firstName;

  const legacy = await client.models.UserProfile.list({
    filter: { ownerEmail: { eq: email } },
    selectionSet: ["firstName", "updatedAt"] as const,
  });
  return legacy.errors?.length ? "" : latestFirstName(legacy.data);
}

function AccountMenu({
  user,
  profilePath,
  onSignOut,
}: {
  user: AuthUser;
  profilePath: string;
  onSignOut: () => Promise<void>;
}) {
  const [firstName, setFirstName] = useState("");
  const disclosure = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    let profileUpdated = false;
    const stopListening = Hub.listen("profile", ({ payload }) => {
      const details = payload.data;
      if (
        payload.event === "saved" &&
        details && typeof details === "object" &&
        "userId" in details && details.userId === user.userId &&
        "firstName" in details && typeof details.firstName === "string"
      ) {
        profileUpdated = true;
        setFirstName(details.firstName);
      }
    });

    void loadFirstName(user)
      .then((name) => {
        if (active && !profileUpdated) setFirstName(name);
      })
      .catch((error) => console.error("Could not load the account name:", error));

    function closeOutside(event: PointerEvent) {
      const menu = disclosure.current;
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) {
        menu.open = false;
      }
    }

    document.addEventListener("pointerdown", closeOutside);
    return () => {
      active = false;
      stopListening();
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [user]);

  function closeMenu() {
    if (disclosure.current) disclosure.current.open = false;
    summary.current?.focus();
  }

  return (
    <details
      className="coast-account"
      ref={disclosure}
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.preventDefault();
          closeMenu();
        }
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }}
    >
      <summary className="coast-account__trigger" ref={summary}>
        <span className="coast-account__avatar" aria-hidden="true">
          {firstName ? Array.from(firstName)[0].toLocaleUpperCase() : <FaUser />}
        </span>
        <span className="coast-account__name">{firstName || "Account"}</span>
        <FaChevronDown aria-hidden="true" />
      </summary>
      <div className="coast-account__actions">
        <Link to={profilePath} onClick={closeMenu}>Profile</Link>
        <button type="button" onClick={() => {
          closeMenu();
          void onSignOut();
        }}>
          Sign Out
        </button>
      </div>
    </details>
  );
}

function Navbar({ isIOS }: { isIOS: boolean }) {
  const [user, setUser] = useState<AuthUser | null>(null);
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
          setUser(null);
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

      setUser(currentUser);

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
      setUser(null);
      setIsOwner(false);
    } finally {
      setIsCheckingAuth(false);
    }
  }

  async function handleLogout() {
    try {
      await signOut();
      setUser(null);
      setIsOwner(false);
      navigate("/");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  const profilePath = isOwner ? "/owner" : "/user";

  return (
    <header className={isIOS ? "coast-header" : "coast-header coast-header--web"}>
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

          {isIOS && (
            user && !isCheckingAuth ? (
              <NavLink className="nav-link" to={profilePath}>
                <FaUser aria-hidden="true" />
                Profile
              </NavLink>
            ) : (
              <button
                type="button"
                className="nav-link"
                disabled={isCheckingAuth}
                onClick={() => window.alert("Sign in to view profile")}
              >
                <FaUser aria-hidden="true" />
                Profile
              </button>
            )
          )}
        </nav>

        {!isCheckingAuth && (
          user ? (
            <AccountMenu
              key={user.userId}
              user={user}
              profilePath={profilePath}
              onSignOut={handleLogout}
            />
          ) : (
            <NavLink className="nav-link coast-header__sign-in" to="/login">
              Sign In
            </NavLink>
          )
        )}
      </div>
    </header>
  );
}

export default Navbar;
