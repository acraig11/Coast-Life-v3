import { Capacitor, registerPlugin } from "@capacitor/core";
import { useEffect, useState } from "react";
import SocialMedia from "../components/SocialMedia";
import { Link } from "react-router-dom";
import { FaGolfBall, FaShip, FaFish, FaCompass, FaPlay } from "react-icons/fa";
import "./home.css";
import "./home-sponsor.css";

const quickLinks = [
  { label: "Golf", to: "/booking?experience=Golf", Icon: FaGolfBall },
  { label: "Boating", to: "/booking?experience=Boat", Icon: FaShip },
  { label: "Fishing", to: "/booking?experience=Fishing", Icon: FaFish },
  { label: "Other Experiences", to: "/booking?", Icon: FaCompass },
];

type YouTubeVideo = {
  id: string;
  embedUrl: string;
};

const YouTubePlayer = registerPlugin<{
  open(options: { videoId: string }): Promise<void>;
}>("YouTubePlayer");

function Video({ video, title }: { video: YouTubeVideo; title: string }) {
  if (Capacitor.getPlatform() === "ios") {
    const watchUrl = `https://www.youtube.com/watch?v=${video.id}`;

    return (
      <a
        className="coast-home__video coast-home__video-preview"
        href={watchUrl}
        aria-label={`Play ${title}`}
        onClick={async (event) => {
          event.preventDefault();
          try {
            await YouTubePlayer.open({ videoId: video.id });
          } catch {
            window.location.assign(watchUrl);
          }
        }}
      >
        <img
          src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
          alt=""
          loading="lazy"
        />
        <span className="coast-home__video-play">
          <FaPlay aria-hidden="true" />
          Play video
        </span>
      </a>
    );
  }

  return (
    <iframe
      className="coast-home__video"
      src={video.embedUrl}
      title={title}
      loading="lazy"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    />
  );
}

async function fetchYouTubeVideo(rawUrl: string): Promise<YouTubeVideo | null> {
  try {
    const response = await fetch(`${rawUrl}?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("Failed to fetch video URL:", response.status);
      return null;
    }

    const url = new URL((await response.text()).trim());
    if (url.protocol !== "https:") return null;

    const [, page, pathId] = url.pathname.split("/");
    let id: string | null = null;

    if (url.hostname === "youtu.be") {
      id = page;
    } else if (
      ["www.youtube.com", "youtube.com", "m.youtube.com", "www.youtube-nocookie.com"].includes(url.hostname)
    ) {
      if (page === "watch") id = url.searchParams.get("v");
      if (page === "shorts" || page === "embed") id = pathId;
    }

    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;

    return {
      id,
      embedUrl: page === "embed"
        ? url.href
        : `https://www.youtube.com/embed/${id}`,
    };
  } catch (error) {
    console.error("Error fetching video URL:", error);
    return null;
  }
}

const VIDEO_SOURCE_1 =
  "https://raw.githubusercontent.com/acraig11/coast-life-user-content/main/reels.txt";

const VIDEO_SOURCE_2 =
  "https://raw.githubusercontent.com/acraig11/coast-life-user-content/main/Reels2.txt";

function Sponsor() {
  const [showLogo, setShowLogo] = useState(true);

  if (!showLogo) return null;

  return (
    <div className="coast-home__sponsor">
      <a
        href="https://strictlyfriendly.com"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Visit Strictly Friendly (opens in a new window)"
      >
        <img
          className="coast-home__sponsor-logo"
          src="/images/strictly-friendly-logo.png"
          alt="Strictly Friendly"
          loading="lazy"
          onError={() => setShowLogo(false)}
        />
      </a>
    </div>
  );
}

export default function Home() {
  const [video1, setVideo1] = useState<YouTubeVideo | null>(null);
  const [video2, setVideo2] = useState<YouTubeVideo | null>(null);

  useEffect(() => {
    void fetchYouTubeVideo(VIDEO_SOURCE_1).then(setVideo1);
    void fetchYouTubeVideo(VIDEO_SOURCE_2).then(setVideo2);
  }, []);

  return (
    <div className="coast-home">
      <section className="coast-home__hero" aria-labelledby="coast-home-title">
        <div className="coast-home__intro">
          <h1 id="coast-home-title">Make a day of it.</h1>
          <p>Find your next day on the water or round on the green with Coast Life.</p>
          <Link className="coast-home__cta" to="/booking">
            Explore Experiences
          </Link>
        </div>
        <div className="coast-home__hero-photo">
          <img src="/images/coastal-cruiser.png" alt="" />
        </div>
      </section>

      <nav className="coast-home__quick-links" aria-label="Quick Links">
        <p>Quick Links</p>
        {quickLinks.map(({ label, to, Icon }) => (
          <Link key={label} to={to}>
            <Icon aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>

      <section className="coast-home__entertainment" aria-labelledby="coast-home-entertainment">
        <h2 id="coast-home-entertainment">Entertainment Content presented by{Capacitor.getPlatform() === "ios" ? <br /> : " "}<i style={{ fontStyle: "italic" }}>Strictly Friendly</i></h2>
        <div className="coast-home__video-grid">
          {video1 && <Video video={video1} title="Featured Video 1" />}
          {video2 && <Video video={video2} title="Featured Video 2" />}
        </div>
        <Sponsor />
      </section>
      <SocialMedia />
    </div>
  );
}
