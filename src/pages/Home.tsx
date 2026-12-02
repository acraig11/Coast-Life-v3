import { useEffect, useState } from "react";
import SocialMedia from "../components/SocialMedia";
import { Link } from "react-router-dom";
import { FaGolfBall, FaShip, FaFish, FaCompass } from "react-icons/fa";
import "./home.css";

const quickLinks = [
  { label: "Golf", to: "/booking?experience=Golf", Icon: FaGolfBall },
  { label: "Boating", to: "/booking?experience=Boat", Icon: FaShip },
  { label: "Fishing", to: "/booking?experience=Fishing", Icon: FaFish },
  { label: "Other Experiences", to: "/booking?", Icon: FaCompass },
];

function Video({ url, title }: { url: string; title: string }) {
  return (
    <iframe
      className="coast-home__video"
      src={url}
      title={title}
      loading="lazy"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    />
  );
}

/**
 * Fetch a YouTube embed URL from a GitHub raw text file
 */
async function fetchYoutubeEmbedUrl(rawUrl: string): Promise<string | null> {
  try {
    //console.log("Fetching from GitHub URL:", rawUrl);

    const res = await fetch(`${rawUrl}?t=${Date.now()}`, {
      cache: "no-store",
    });

    //console.log("GitHub response status:", res.status, res.statusText);

    if (!res.ok) {
      console.error("Failed to fetch video URL:", res.status);
      return null;
    }

    const text = await res.text();
    //console.log("Raw response text from GitHub:", text);

    const trimmed = text.trim();
    //console.log("Trimmed text:", trimmed);

    // basic safety check
    if (!trimmed.includes("youtube.com")) {
      console.warn("Text does not include youtube.com");
      return null;
    }

    // convert shorts → embed
    if (trimmed.includes("youtube.com/shorts/")) {
      const id = trimmed.split("/shorts/")[1]?.split("?")[0];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }

    return trimmed;
  } catch (err) {
    console.error("Error fetching video URL:", err);
    return null;
  }
}

// ✅ Two separate GitHub sources (create a 2nd file in the repo)
const VIDEO_SOURCE_1 =
  "https://raw.githubusercontent.com/acraig11/coast-life-user-content/main/reels.txt";

const VIDEO_SOURCE_2 =
  "https://raw.githubusercontent.com/acraig11/coast-life-user-content/main/Reels2.txt";

export default function Home() {
  const [videoUrl1, setVideoUrl1] = useState<string | null>(null);
  const [videoUrl2, setVideoUrl2] = useState<string | null>(null);

  useEffect(() => {
    fetchYoutubeEmbedUrl(VIDEO_SOURCE_1).then((url) => {
      //console.log("Final videoUrl1 being set:", url);
      setVideoUrl1(url);
    });

    fetchYoutubeEmbedUrl(VIDEO_SOURCE_2).then((url) => {
      //console.log("Final videoUrl2 being set:", url);
      setVideoUrl2(url);
    });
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
        <h2 id="coast-home-entertainment">Entertainment Content</h2>
        <div className="coast-home__video-grid">
          {videoUrl1 && <Video url={videoUrl1} title="Featured Video 1" />}
          {videoUrl2 && <Video url={videoUrl2} title="Featured Video 2" />}
        </div>
      </section>
      <SocialMedia />
    </div>
  );
}
