import React, { useState, useMemo } from "react";
import { Author } from "../types";
import { submitContact } from "../lib/api";
import { 
  CheckCircle2, AlertCircle, Shield, FileText, Cookie, AlertTriangle, 
  BookOpen, Mail, MapPin, Phone, Users, Instagram, Facebook, Linkedin, 
  ArrowRight, Award, Film, Sparkles, Building2, Newspaper, ExternalLink 
} from "lucide-react";

const XIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);

export interface TeamMember {
  name: string;
  designation: string;
  roleSubtitle: string;
  bio: string;
  photo: string;
  department: "editorial" | "social" | "creative";
  departmentLabel: string;
  tags: string[];
}

export const TEAM_MEMBERS: TeamMember[] = [
  {
    name: "Anuva Sharma",
    designation: "Content Associate",
    roleSubtitle: "Narrative Craft & Character Studies",
    bio: "A creative and passionate writer, proficient in crafting compelling narratives. A hardworking individual with an eagerness to bring characters to life, and deliver nuanced, thought-provoking content by immersing self in the craft of storytelling.",
    photo: "/team/anuva-sharma.jpeg",
    department: "editorial",
    departmentLabel: "Editorial & Content",
    tags: ["Storytelling", "Nuanced Narratives", "Character Studies", "Screenplays"]
  },
  {
    name: "Bhoomi Madhukar",
    designation: "Content Executive",
    roleSubtitle: "Cinema News & Film Releases",
    bio: "Covers breaking cinema news, upcoming film releases, and key industry developments across global territories.",
    photo: "/team/bhoomi-madhukar.jpeg",
    department: "editorial",
    departmentLabel: "Editorial & Content",
    tags: ["Cinema News", "Film Releases", "Industry Updates", "Press Dispatches"]
  },
  {
    name: "Maitri Modi",
    designation: "Content Executive",
    roleSubtitle: "Box Office & Review Desk",
    bio: "I write articles covering cinema news, upcoming film releases, and the latest developments in the film industry. My work also involves researching global entertainment news, tracking the latest updates from the film world, covering box office collections, reviewing films, compiling review roundups, and reporting on other major film industry developments.",
    photo: "/team/maitri-modi.jpeg",
    department: "editorial",
    departmentLabel: "Editorial & Content",
    tags: ["Box Office", "Review Roundups", "Global Cinema", "Trade Analytics"]
  },
  {
    name: "Ria Giri",
    designation: "Social Media Executive",
    roleSubtitle: "Digital Strategy & Audience Growth",
    bio: "Cinema professional specializing in social media strategy, YouTube channel growth, and digital storytelling across film and music culture.",
    photo: "/team/ria-giri.jpeg",
    department: "social",
    departmentLabel: "Social & Digital",
    tags: ["Social Media", "YouTube Management", "Digital Strategy", "Music & Cinema"]
  },
  {
    name: "Devshish Maddheshiya",
    designation: "Video Editor",
    roleSubtitle: "Visual Storytelling & Post-Production",
    bio: "I am passionate about creative storytelling and filmmaking.",
    photo: "/team/devshish-maddheshiya.jpeg",
    department: "creative",
    departmentLabel: "Video & Design",
    tags: ["Video Editing", "Creative Storytelling", "Filmmaking", "Visual Motion"]
  },
  {
    name: "Uday Murkar",
    designation: "Graphic Designer",
    roleSubtitle: "Visual Identity & Promotional Key Art",
    bio: "I am a creative Graphic Designer with 1.5 years of experience in designing posters, social media creatives, and promotional materials. I have hands-on experience with Adobe Photoshop, Adobe Illustrator, and CorelDRAW. I am passionate about creating visually appealing designs that effectively communicate ideas and messages.",
    photo: "/team/uday-murkar.jpeg",
    department: "creative",
    departmentLabel: "Video & Design",
    tags: ["Graphic Design", "Photoshop", "Illustrator", "Poster Design"]
  },
];

interface StaticPagesProps {
  page: string;
  authors?: Author[];
  onNavigate?: (page: string) => void;
}

export default function StaticPages({ page, authors = [], onNavigate }: StaticPagesProps) {
  const [teamFilter, setTeamFilter] = useState<"all" | "editorial" | "social" | "creative">("all");

  // Always sync Team & Editorial Writers dynamically from live backend Authors
  const liveTeamMembers = useMemo<TeamMember[]>(() => {
    if (!Array.isArray(authors) || authors.length === 0) return TEAM_MEMBERS;
    const defaultsByName = new Map(
      TEAM_MEMBERS.map((m) => [m.name.trim().toLowerCase(), m])
    );
    return authors.map((a) => {
      const def = defaultsByName.get((a.name || "").trim().toLowerCase());
      const roleLower = (a.role || "").toLowerCase();
      const dept: "editorial" | "social" | "creative" = def?.department
        ? def.department
        : /social|digital|seo|market/i.test(roleLower)
        ? "social"
        : /video|design|graphic|visual|art/i.test(roleLower)
        ? "creative"
        : "editorial";
      const deptLabel =
        dept === "social"
          ? "Social & Digital"
          : dept === "creative"
          ? "Video & Design"
          : "Editorial & Content";
      return {
        name: a.name,
        designation: a.role || def?.designation || "Editorial Writer",
        roleSubtitle: def?.roleSubtitle || a.role || "Film Journalism & Analysis",
        bio: a.bio || def?.bio || "Contributor at Planet of Films.",
        photo: a.avatar || def?.photo || "/pof-logo.png",
        department: dept,
        departmentLabel: def?.departmentLabel || deptLabel,
        tags: def?.tags || [a.role || "Editorial", "Cinema"],
      };
    });
  }, [authors]);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    mobile: "",
    message: ""
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) {
      setStatusMessage({ type: "error", text: "Please fill out all required fields." });
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await submitContact(formData);
      if (res.success) {
        setStatusMessage({ type: "success", text: "Your message has been transmitted to the editorial desk. We will respond promptly." });
        setFormData({ name: "", email: "", mobile: "", message: "" });
      } else {
        setStatusMessage({ type: "error", text: (res as any).error || res.message || "Failed to transmit message. Please try again." });
      }
    } catch {
      setStatusMessage({ type: "error", text: "A network error occurred. Please try again." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPageTitle = () => {
    switch(page) {
      case "about-us": return "About Planet of Films";
      case "team": return "Editorial & Creative Team";
      case "contact-us": return "Contact Editorial Desk";
      case "privacy-policy": return "Privacy Policy";
      case "terms-of-service": return "Terms of Service";
      case "cookie-policy": return "Cookie Policy";
      case "disclaimer": return "Legal Disclaimer";
      case "editorial-policy": return "Editorial Guidelines & Standards";
      default: return "Information";
    }
  };

  const getPageIcon = () => {
    switch(page) {
      case "team": return <Users className="w-6 h-6 text-accent" />;
      case "privacy-policy": return <Shield className="w-6 h-6 text-accent" />;
      case "terms-of-service": return <FileText className="w-6 h-6 text-accent" />;
      case "cookie-policy": return <Cookie className="w-6 h-6 text-accent" />;
      case "disclaimer": return <AlertTriangle className="w-6 h-6 text-accent" />;
      case "editorial-policy": return <BookOpen className="w-6 h-6 text-accent" />;
      default: return null;
    }
  };

  const filteredTeam = teamFilter === "all" 
    ? liveTeamMembers 
    : liveTeamMembers.filter(m => m.department === teamFilter);

  /* ─────────────────────────────────────────────────────────────
     1. DEDICATED HIGH-END TEAM PAGE (Full Width Cinema Bureau)
  ───────────────────────────────────────────────────────────── */
  if (page === "team") {
    return (
      <div className="animate-fade-in space-y-12 pb-16">
        {/* Masthead Header with High-Contrast White Text */}
        <div className="border-b border-[#2A2A2A] pb-8 mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Users className="w-6 h-6 text-accent" />
            <span className="kicker text-accent tracking-[0.25em] text-xs uppercase font-bold">
              Official Newsroom Masthead
            </span>
          </div>
          <h1 className="masthead-title text-4xl sm:text-5xl md:text-6xl text-white font-black mb-4 tracking-tight">
            Editorial &amp; Creative Team
          </h1>
          <p className="font-serif text-[#DDD9D0] text-base md:text-lg max-w-3xl leading-relaxed">
            The journalists, critics, editors, and visual creators chronicling global cinema, box office analytics, and festival circuits from our Mumbai newsroom.
          </p>
          <div className="w-24 h-0.5 bg-accent mt-5" />
        </div>

        {/* Bureau Metric Badges */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#121216] border border-[#26262F] p-5 rounded-sm">
            <span className="kicker text-accent text-xs font-mono font-bold block mb-1">Bureau Specialists</span>
            <span className="font-display font-bold text-3xl text-white">6 Creators</span>
            <p className="font-serif text-xs text-[#AAA] mt-1">Writers, Editors &amp; Designers</p>
          </div>
          <div className="bg-[#121216] border border-[#26262F] p-5 rounded-sm">
            <span className="kicker text-accent text-xs font-mono font-bold block mb-1">Published Dispatches</span>
            <span className="font-display font-bold text-3xl text-white">1,970+</span>
            <p className="font-serif text-xs text-[#AAA] mt-1">Articles &amp; Film Analyses</p>
          </div>
          <div className="bg-[#121216] border border-[#26262F] p-5 rounded-sm">
            <span className="kicker text-accent text-xs font-mono font-bold block mb-1">Theatrical Coverage</span>
            <span className="font-display font-bold text-3xl text-white">346+</span>
            <p className="font-serif text-xs text-[#AAA] mt-1">Release Calendars Tracked</p>
          </div>
          <div className="bg-[#121216] border border-[#26262F] p-5 rounded-sm">
            <span className="kicker text-accent text-xs font-mono font-bold block mb-1">Registered Bureau HQ</span>
            <span className="font-display font-bold text-3xl text-white">Mumbai</span>
            <p className="font-serif text-xs text-[#AAA] mt-1">Andheri West Media District</p>
          </div>
        </div>

        {/* Department Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-b border-[#222] pb-4">
          <span className="kicker text-xs uppercase text-[#CCC] font-mono mr-2">Department:</span>
          {[
            { key: "all", label: "All Members", count: liveTeamMembers.length },
            { key: "editorial", label: "Editorial & Content", count: liveTeamMembers.filter(m => m.department === "editorial").length },
            { key: "social", label: "Social & Digital", count: liveTeamMembers.filter(m => m.department === "social").length },
            { key: "creative", label: "Video & Design", count: liveTeamMembers.filter(m => m.department === "creative").length },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setTeamFilter(tab.key as any)}
              className={`px-4 py-2 kicker uppercase text-xs font-bold transition-all rounded-sm flex items-center gap-2 ${
                teamFilter === tab.key
                  ? "bg-accent text-black font-black shadow-md ring-1 ring-accent"
                  : "bg-[#14141A] text-[#AAA] border border-[#26262F] hover:border-[#555] hover:text-white"
              }`}
            >
              <span>{tab.label}</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                teamFilter === tab.key ? "bg-black/20 text-black font-black" : "bg-[#222] text-[#CCC]"
              }`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Team Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredTeam.map((member) => (
            <div
              key={member.name}
              className="bg-[#121216] border border-[#26262F] hover:border-accent p-6 rounded-sm flex flex-col justify-between group transition-all duration-300 shadow-xl hover:shadow-2xl card-hover-lift"
            >
              <div>
                {/* Photo with subtle hover zoom and department badge */}
                <div className="relative w-full aspect-[4/5] rounded-sm overflow-hidden mb-5 bg-[#181822] border border-[#2A2A38]">
                  <img
                    src={member.photo}
                    alt={member.name}
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = "/POF LOGO DARK.png";
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                  <span className="absolute top-3 left-3 bg-black/85 backdrop-blur-md text-accent border border-accent/40 text-[10px] font-mono uppercase font-bold tracking-wider px-2.5 py-1 rounded-full shadow-md">
                    {member.departmentLabel}
                  </span>
                </div>

                <div className="mb-3">
                  <span className="kicker text-accent text-xs font-mono font-bold tracking-wider uppercase block mb-1">
                    {member.designation}
                  </span>
                  <h3 className="font-display font-bold text-2xl text-white group-hover:text-accent transition-colors leading-tight">
                    {member.name}
                  </h3>
                  <span className="text-xs text-[#CCC] font-mono block mt-1">
                    {member.roleSubtitle}
                  </span>
                </div>

                <p className="font-serif text-[#DDD9D0] text-sm leading-relaxed mb-5">
                  {member.bio}
                </p>
              </div>

              {/* Tags */}
              <div className="pt-4 border-t border-[#222]">
                <span className="kicker text-[#CCC] text-[10px] uppercase block mb-2 font-mono">Core Focus Areas</span>
                <div className="flex flex-wrap gap-1.5">
                  {member.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] font-mono text-[#AAA] bg-[#181820] border border-[#2A2A35] px-2.5 py-0.5 rounded-sm"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Mumbai Editorial Bureau Headquarters & Studio Section */}
        <div className="bg-[#121216] border border-[#26262F] rounded-sm p-8 sm:p-12 shadow-2xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-2 text-accent kicker text-xs uppercase font-mono font-bold">
                <Building2 className="w-4 h-4" />
                <span>Editorial Bureau Headquarters</span>
              </div>
              <h2 className="masthead-title text-3xl sm:text-4xl text-white font-black leading-tight">
                Planet of Films Newsroom &amp; Studio
              </h2>
              <p className="font-serif text-[#DDD9D0] text-base leading-relaxed">
                Operating from Mumbai&apos;s prime entertainment corridor, our newsroom houses full-time writers, trade editors, video producers, and visual designers dedicated to uncompromised film journalism and critical integrity.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#222]">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-accent text-xs kicker font-bold uppercase">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Location</span>
                  </div>
                  <p className="font-sans text-xs text-[#BBB] leading-relaxed">
                    1410 Parinee I, Shah Industrial Estate, Off Veera Desai Road, Andheri West, Mumbai- 400053
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-accent text-xs kicker font-bold uppercase">
                    <Phone className="w-3.5 h-3.5" />
                    <span>Press Line</span>
                  </div>
                  <a href="tel:022-45781660" className="font-mono text-xs text-white hover:text-accent transition block">
                    022-45781660
                  </a>
                  <span className="font-sans text-[11px] text-[#CCC] block">Mon - Fri, 10am - 7pm IST</span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-accent text-xs kicker font-bold uppercase">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Editorial Email</span>
                  </div>
                  <a href="mailto:info@smileyfilms.in" className="font-mono text-xs text-white hover:text-accent transition block">
                    info@smileyfilms.in
                  </a>
                  <span className="font-sans text-[11px] text-[#CCC] block">Screeners &amp; Dispatches</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#181820] border border-[#2E2E3A] p-6 sm:p-8 rounded-sm space-y-5">
              <span className="kicker text-accent text-xs font-mono uppercase font-bold block">
                Connect With Our Bureau
              </span>
              <h3 className="font-display font-bold text-xl text-white">
                Official Digital &amp; Social Desks
              </h3>
              <p className="font-serif text-xs text-[#AAA] leading-relaxed">
                Follow our official publication handles for breaking news alerts, premiere dispatches, box office receipts, and editorial debates.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <a
                  href="https://www.instagram.com/planetoffilms?dlrf=MXdydHZjNDE2enUxbQ=="
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#121216] border border-[#2A2A35] hover:border-accent hover:text-accent text-[#DDD9D0] p-3 text-xs kicker font-bold flex items-center gap-2 transition rounded-sm"
                >
                  <Instagram className="w-4 h-4 text-accent" />
                  <span>Instagram</span>
                </a>
                <a
                  href="https://x.com/planetoffilms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#121216] border border-[#2A2A35] hover:border-accent hover:text-accent text-[#DDD9D0] p-3 text-xs kicker font-bold flex items-center gap-2 transition rounded-sm"
                >
                  <XIcon className="w-4 h-4 text-accent" />
                  <span>X (Twitter)</span>
                </a>
                <a
                  href="https://www.facebook.com/share/19EJsdbd7m/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#121216] border border-[#2A2A35] hover:border-accent hover:text-accent text-[#DDD9D0] p-3 text-xs kicker font-bold flex items-center gap-2 transition rounded-sm"
                >
                  <Facebook className="w-4 h-4 text-accent" />
                  <span>Facebook</span>
                </a>
                <a
                  href="https://www.linkedin.com/company/planet-of-films/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#121216] border border-[#2A2A35] hover:border-accent hover:text-accent text-[#DDD9D0] p-3 text-xs kicker font-bold flex items-center gap-2 transition rounded-sm"
                >
                  <Linkedin className="w-4 h-4 text-accent" />
                  <span>LinkedIn</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Pitch a Story / Join the Bureau CTA */}
        <div className="bg-[#14141A] border border-[#26262F] p-8 rounded-sm flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="kicker text-accent text-xs font-mono uppercase font-bold block">
              Editorial Submissions &amp; Collaborations
            </span>
            <h3 className="font-display font-bold text-2xl text-white">
              Pitch a Story to Planet of Films
            </h3>
            <p className="font-serif text-sm text-[#DDD9D0] max-w-2xl leading-relaxed">
              Are you a cinema journalist, film critic, or industry researcher? Send your story pitch, festival screening request, or retrospective inquiry directly to our desk.
            </p>
          </div>
          <button
            onClick={() => onNavigate?.("contact-us")}
            className="bg-accent text-black hover:bg-white font-sans text-xs font-black uppercase tracking-widest px-6 py-3.5 transition-all flex items-center gap-2 whitespace-nowrap rounded-sm cursor-pointer shadow-lg"
          >
            <span>Contact Editorial Desk</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  /* ─────────────────────────────────────────────────────────────
     2. STANDARD STATIC PAGES (About Us, Contact, Legal Policies)
  ───────────────────────────────────────────────────────────── */
  return (
    <div className="animate-fade-in max-w-4xl mx-auto py-10 px-4 sm:px-6">
      {/* High-Contrast Masthead Header with Crisp White Text on Dark Background */}
      <div className="border-b border-[#2A2A2A] pb-6 mb-10">
        <div className="flex items-center gap-3 mb-2">
          {getPageIcon()}
          <span className="kicker text-accent tracking-widest text-xs uppercase font-bold">
            Official Publication Dossier
          </span>
        </div>
        <h1 className="masthead-title text-4xl md:text-5xl text-white font-black mb-3">
          {getPageTitle()}
        </h1>
        <p className="font-serif italic text-[#DDD9D0] text-sm">
          Planet of Films • Established Global Film Journalism &amp; Cinema Intelligence
        </p>
        <div className="w-20 h-0.5 bg-accent mt-4" />
      </div>

      {/* Main Content Area */}
      <div className="bg-white border border-[#DDD9D0] p-6 sm:p-10 shadow-sm leading-relaxed text-[#222]">
        
        {/* 1. ABOUT US */}
        {page === "about-us" && (
          <div className="space-y-8 font-serif text-base sm:text-lg">
            <p className="first-letter:text-5xl first-letter:font-display first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:text-[#0E0E0E]">
              Planet of Films is a premier independent cinema publication dedicated to global film journalism, box office trade analytics, international festival dispatches, and in-depth critical analysis.
            </p>
            <p>
              Operating at the intersection of cinematic art and industry commerce, our bureau covers Hollywood, Bollywood, East Asian cinema, and European film markets. From the red carpets of Cannes, Venice, and Busan to weekly box office returns and emerging streaming platforms, our mission is to deliver rigorous, thoughtful, and uncompromised film coverage.
            </p>

            <h3 className="font-display font-bold text-2xl text-[#0E0E0E] pt-4 border-t border-[#DDD9D0]">
              Our Editorial Pillars
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-sans text-sm pt-2">
              <div className="border border-[#DDD9D0] bg-[#FAF9F5] p-5">
                <h4 className="font-bold text-[#0E0E0E] text-base mb-2 uppercase kicker tracking-wide text-accent">Trade Intelligence</h4>
                <p className="text-[#555] font-serif">Comprehensive theatrical grosses, recovery ratios, budget breakdowns, and distributor performance metrics.</p>
              </div>
              <div className="border border-[#DDD9D0] bg-[#FAF9F5] p-5">
                <h4 className="font-bold text-[#0E0E0E] text-base mb-2 uppercase kicker tracking-wide text-accent">Festival Circuits</h4>
                <p className="text-[#555] font-serif">Accredited on-the-ground reporting and awards season forecasting across Cannes, Venice, Berlinale, and the Oscars.</p>
              </div>
              <div className="border border-[#DDD9D0] bg-[#FAF9F5] p-5">
                <h4 className="font-bold text-[#0E0E0E] text-base mb-2 uppercase kicker tracking-wide text-accent">Critical Rigor</h4>
                <p className="text-[#555] font-serif">Nuanced film reviews, retrospective deconstructions, and director spotlights devoid of promotional puffery.</p>
              </div>
            </div>

            {/* Editorial & Creative Team Bios Directly on About Us */}
            <div className="pt-8 border-t border-[#DDD9D0] space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="kicker text-accent text-xs font-bold block mb-1">Meet Our Specialists</span>
                  <h4 className="font-display font-bold text-2xl text-[#0E0E0E]">
                    Editorial &amp; Creative Team
                  </h4>
                  <p className="font-serif text-[#666] text-xs mt-1">
                    {liveTeamMembers.length} journalists, editors, and visual artists powering the Planet of Films newsroom.
                  </p>
                </div>
                <button
                  onClick={() => onNavigate?.("team")}
                  className="bg-[#0E0E0E] text-white hover:bg-accent hover:text-black kicker text-xs uppercase font-bold px-5 py-2.5 transition flex items-center gap-2 cursor-pointer"
                >
                  <span>View Full Team Page</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 font-sans">
                {liveTeamMembers.map((member) => (
                  <div key={member.name} className="border border-[#DDD9D0] bg-[#FAF9F5] p-4 flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={member.photo}
                        alt={member.name}
                        className="w-14 h-14 rounded-full object-cover object-top border border-[#DDD9D0] flex-shrink-0"
                      />
                      <div>
                        <h5 className="font-display font-bold text-lg text-[#0E0E0E] leading-tight">
                          {member.name}
                        </h5>
                        <span className="kicker text-[10px] text-accent font-bold uppercase block">
                          {member.designation}
                        </span>
                      </div>
                    </div>
                    <p className="font-serif text-xs text-[#444] leading-relaxed">
                      {member.bio}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 2. CONTACT US */}
        {page === "contact-us" && (
          <div className="space-y-8">
            <p className="font-serif text-base text-[#555]">
              We welcome editorial inquiries, press screeners, festival invitations, syndication requests, and advertising proposals.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-sans text-xs kicker uppercase pb-6 border-b border-[#DDD9D0]">
              <div className="flex items-center gap-3 p-4 bg-[#FAF9F5] border border-[#DDD9D0]">
                <Mail className="w-5 h-5 text-accent flex-shrink-0" />
                <div>
                  <span className="text-[#888] block text-[10px]">Official Bureau Email</span>
                  <a href="mailto:info@smileyfilms.in" className="text-[#0E0E0E] hover:text-accent font-sans font-bold text-xs">
                    info@smileyfilms.in
                  </a>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 bg-[#FAF9F5] border border-[#DDD9D0]">
                <Phone className="w-5 h-5 text-accent flex-shrink-0" />
                <div>
                  <span className="text-[#888] block text-[10px]">Press &amp; Editorial Line</span>
                  <a href="tel:022-45781660" className="text-[#0E0E0E] hover:text-accent font-sans font-bold text-xs">
                    022-45781660
                  </a>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 bg-[#FAF9F5] border border-[#DDD9D0]">
                <MapPin className="w-5 h-5 text-accent flex-shrink-0" />
                <div>
                  <span className="text-[#888] block text-[10px]">Registered Office</span>
                  <span className="text-[#0E0E0E] normal-case font-sans text-xs leading-tight block">
                    1410 Parinee I, Shah Industrial Estate, Off Veera Desai Road, Andheri West, Mumbai- 400053
                  </span>
                </div>
              </div>
            </div>

            {/* Official Social Media Channels */}
            <div className="bg-[#FAF9F5] border border-[#DDD9D0] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <span className="kicker text-[#888] text-[10px] uppercase font-bold block">Follow Our Bureau</span>
                <span className="font-display font-bold text-sm text-[#0E0E0E]">Official Social Media Desks</span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href="https://www.instagram.com/planetoffilms?dlrf=MXdydHZjNDE2enUxbQ=="
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 border border-[#DDD9D0] bg-white hover:border-[#0E0E0E] hover:text-accent text-xs kicker font-bold flex items-center gap-1.5 transition"
                >
                  <Instagram className="w-3.5 h-3.5" /> Instagram
                </a>
                <a
                  href="https://www.facebook.com/share/19EJsdbd7m/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 border border-[#DDD9D0] bg-white hover:border-[#0E0E0E] hover:text-accent text-xs kicker font-bold flex items-center gap-1.5 transition"
                >
                  <Facebook className="w-3.5 h-3.5" /> Facebook
                </a>
                <a
                  href="https://www.linkedin.com/company/planet-of-films/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 border border-[#DDD9D0] bg-white hover:border-[#0E0E0E] hover:text-accent text-xs kicker font-bold flex items-center gap-1.5 transition"
                >
                  <Linkedin className="w-3.5 h-3.5" /> LinkedIn
                </a>
                <a
                  href="https://x.com/planetoffilms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 border border-[#DDD9D0] bg-white hover:border-[#0E0E0E] hover:text-accent text-xs kicker font-bold flex items-center gap-1.5 transition"
                >
                  <XIcon className="w-3.5 h-3.5" /> X (Twitter)
                </a>
              </div>
            </div>

            {statusMessage && (
              <div className={`p-4 border text-sm flex items-center gap-3 ${
                statusMessage.type === "success" 
                  ? "bg-green-50 border-green-200 text-green-800" 
                  : "bg-red-50 border-red-200 text-red-800"
              }`}>
                {statusMessage.type === "success" ? <CheckCircle2 className="w-5 h-5 flex-shrink-0" /> : <AlertCircle className="w-5 h-5 flex-shrink-0" />}
                <span>{statusMessage.text}</span>
              </div>
            )}

            <form onSubmit={handleContactSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block kicker text-xs uppercase text-[#555] mb-1.5 font-bold">Your Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    placeholder="e.g. Christopher Nolan"
                    className="w-full bg-[#FAF9F5] border border-[#DDD9D0] p-3 text-sm focus:outline-none focus:border-black transition"
                  />
                </div>
                <div>
                  <label className="block kicker text-xs uppercase text-[#555] mb-1.5 font-bold">Email Address *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                    placeholder="director@studio.com"
                    className="w-full bg-[#FAF9F5] border border-[#DDD9D0] p-3 text-sm focus:outline-none focus:border-black transition"
                  />
                </div>
              </div>

              <div>
                <label className="block kicker text-xs uppercase text-[#555] mb-1.5 font-bold">Phone Number (Optional)</label>
                <input
                  type="tel"
                  name="mobile"
                  value={formData.mobile}
                  onChange={handleInputChange}
                  placeholder="+1 (555) 000-0000"
                  className="w-full bg-[#FAF9F5] border border-[#DDD9D0] p-3 text-sm focus:outline-none focus:border-black transition"
                />
              </div>

              <div>
                <label className="block kicker text-xs uppercase text-[#555] mb-1.5 font-bold">Message / Inquiry *</label>
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleInputChange}
                  rows={5}
                  required
                  placeholder="Outline your press screener request, correction, or advertising proposal..."
                  className="w-full bg-[#FAF9F5] border border-[#DDD9D0] p-3 text-sm focus:outline-none focus:border-black transition"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-[#0E0E0E] text-white px-8 py-3 text-xs kicker uppercase font-bold tracking-widest hover:bg-accent hover:text-black transition flex items-center gap-2"
              >
                {isSubmitting ? "Transmitting..." : "Send Message"}
              </button>
            </form>
          </div>
        )}

        {/* 3. PRIVACY POLICY */}
        {page === "privacy-policy" && (
          <div className="space-y-6 font-serif text-sm sm:text-base leading-relaxed">
            <p className="text-xs font-mono text-[#888] border-b border-[#DDD9D0] pb-2">
              Last Updated: October 31, 2026 • Effective Date: October 31, 2026
            </p>
            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">1. Overview &amp; Commitment</h3>
            <p>
              Planet of Films (&quot;POF&quot;, &quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) respects the privacy of our readers and contributors. This Privacy Policy details how we collect, store, utilize, and protect your information when you visit our website (planetoffilms.com), mobile application (PWA), and associated syndication feeds.
            </p>

            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">2. Information We Collect</h3>
            <p>
              <strong>Personal Data:</strong> We only collect personally identifiable information—such as your name and email address—when voluntarily provided through our newsletter subscription (&quot;The Dispatch&quot;), contact submissions, or community poll voting.
            </p>
            <p>
              <strong>Automated Analytics:</strong> We process non-personally identifiable diagnostic data, including browser type, operating system, approximate geographic region, page interaction timings, and referral headers, to monitor server latency and optimize reading performance.
            </p>

            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">3. Double Opt-In Newsletter &amp; Data Retention</h3>
            <p>
              Subscribing to our newsletter requires double opt-in confirmation. We do not sell, rent, or trade reader mailing lists with third parties. Every dispatch contains an immediate, single-click unsubscribe link.
            </p>

            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">4. GDPR &amp; CCPA Compliance</h3>
            <p>
              Under the General Data Protection Regulation (GDPR) and California Consumer Privacy Act (CCPA), you retain the right to request access to, rectification of, or erasure of any personal records maintained by our systems. Inquiries may be addressed to <em>privacy@planetoffilms.com</em>.
            </p>
          </div>
        )}

        {/* 4. TERMS OF SERVICE */}
        {page === "terms-of-service" && (
          <div className="space-y-6 font-serif text-sm sm:text-base leading-relaxed">
            <p className="text-xs font-mono text-[#888] border-b border-[#DDD9D0] pb-2">
              Last Updated: October 31, 2026
            </p>
            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">1. Acceptance of Terms</h3>
            <p>
              By accessing Planet of Films through web or mobile interfaces, you agree to be bound by these Terms of Service and all applicable international copyright laws. If you do not agree, you are prohibited from utilizing this platform.
            </p>

            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">2. Intellectual Property &amp; Syndication</h3>
            <p>
              All original written essays, reviews, box office models, festival coverage, and editorial commentary published on Planet of Films are the proprietary intellectual property of Planet of Films and its accredited journalists. Short quotations are permitted with explicit attribution and a direct hyperlink. Full reproduction without written authorization is strictly prohibited.
            </p>

            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">3. User Conduct &amp; Community Polls</h3>
            <p>
              Participation in community polls, comment spaces, and debate forums must adhere to standards of civil discourse. We reserve the unilateral right to invalidate automated bot submissions or abusive traffic bursts via our rate-limiting firewalls.
            </p>
          </div>
        )}

        {/* 5. COOKIE POLICY */}
        {page === "cookie-policy" && (
          <div className="space-y-6 font-serif text-sm sm:text-base leading-relaxed">
            <p className="text-xs font-mono text-[#888] border-b border-[#DDD9D0] pb-2">
              Last Updated: October 31, 2026
            </p>
            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">1. What Are Cookies?</h3>
            <p>
              Cookies and local storage tokens are small text fragments stored on your device to enhance navigation speed, maintain reading preferences (such as preferred language and dark mode), and remember your vote in editorial ballots.
            </p>

            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">2. Types of Cookies We Deploy</h3>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Essential &amp; Security Cookies:</strong> Cryptographic CSRF tokens and HMAC session cookies necessary for authenticated administrative functions and brute-force prevention.</li>
              <li><strong>Preference Storage:</strong> Local storage keys that persist your chosen language (e.g. <code>pof-lang</code>) and PWA prompt dismissals.</li>
              <li><strong>Offline Service Worker Cache:</strong> Precached application shells and recent articles stored in Cache Storage to facilitate seamless offline reading.</li>
            </ul>

            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">3. Managing Cookies</h3>
            <p>
              You can disable or purge cookies through your browser settings at any time. Doing so will not restrict your access to public articles, though customized language preferences will revert to defaults.
            </p>
          </div>
        )}

        {/* 6. LEGAL DISCLAIMER */}
        {page === "disclaimer" && (
          <div className="space-y-6 font-serif text-sm sm:text-base leading-relaxed">
            <p className="text-xs font-mono text-[#888] border-b border-[#DDD9D0] pb-2">
              Last Updated: October 31, 2026
            </p>
            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">1. Editorial Commentary &amp; Fair Use</h3>
            <p>
              Planet of Films is a journalistic publication. Film stills, key art, movie posters, and promotional trailers displayed on this site are utilized strictly under the <strong>Fair Use Doctrine</strong> (17 U.S.C. § 107) for purposes of criticism, review, news reporting, scholarship, and cinematic commentary.
            </p>

            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">2. Box Office &amp; Trade Forecasts</h3>
            <p>
              Financial statistics, theatrical gross projections, and recovery metrics are derived from verified studio reports, trade distributors, and industry consensus. While compiled with rigorous care, theatrical predictions are analytical estimates and should not be construed as investment or securities advice.
            </p>

            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">3. Trademark Notices</h3>
            <p>
              All studio trademarks, distributor insignias, film titles, and brand logos mentioned herein are the property of their respective trademark holders.
            </p>
          </div>
        )}

        {/* 7. EDITORIAL POLICY */}
        {page === "editorial-policy" && (
          <div className="space-y-6 font-serif text-sm sm:text-base leading-relaxed">
            <p className="text-xs font-mono text-[#888] border-b border-[#DDD9D0] pb-2">
              Last Updated: October 31, 2026
            </p>
            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">1. Journalistic Independence</h3>
            <p>
              Planet of Films maintains absolute independence from movie studios, streaming platforms, talent agencies, and promotional PR firms. Our critics do not accept paid consideration or compensation in exchange for favorable reviews or editorial coverage.
            </p>

            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">2. Corrections &amp; Transparency</h3>
            <p>
              We are committed to factual accuracy. When a factual error occurs in reporting, release calendars, or financial numbers, we promptly append a transparent correction notice at the foot of the affected dossier. Readers may submit corrections to <em>editorial@planetoffilms.com</em>.
            </p>

            <h3 className="font-display font-bold text-xl text-[#0E0E0E]">3. Retrospectives vs. New Releases</h3>
            <p>
              Our Review Round Up bureau regularly analyzes cinema classics and historical masterpieces (e.g. 2019 or earlier films). Retrospective essays are clearly categorized and badged as Cinema Retrospectives to distinguish them from current theatrical debuts.
            </p>
          </div>
        )}

      </div>
    </div>
  );
}
