import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Shield, Globe, User, Search, Lock, Bell, Database, CreditCard, Cpu, Terminal, Code, Webhook, CalendarClock, CircleDollarSignIcon } from "lucide-react";
import MatrixRain from "@/components/common/MatrixRain";

const PublicAboutPage = () => {
  const navigate = useNavigate();

  const categories = [
    { icon: Cpu, title: "Cloud & Infrastructure", items: "AWS, GCP, Azure, Heroku, DigitalOcean, Vercel, Netlify" },
    { icon: Database, title: "Databases", items: "MongoDB, PostgreSQL, MySQL, Redis, MSSQL" },
    { icon: CreditCard, title: "Payment & E-commerce", items: "Stripe, PayPal, Square, Shopify" },
    { icon: Terminal, title: "AI & APIs", items: "OpenAI, Anthropic, HuggingFace, Cohere" },
  ];

  const badges = [
    { name: "AWS Keys", color: "orange" },
    { name: "GitHub Tokens", color: "purple" },
    { name: "Google/GCP", color: "blue" },
    { name: "MongoDB", color: "green" },
    { name: "PostgreSQL", color: "blue" },
    { name: "MySQL", color: "orange" },
    { name: "Redis", color: "red" },
    { name: "Stripe", color: "purple" },
    { name: "OpenAI", color: "teal" },
    { name: "Discord", color: "indigo" },
    { name: "Slack", color: "purple" },
    { name: "Telegram", color: "blue" },
    { name: "Twilio", color: "red" },
    { name: "SendGrid", color: "blue" },
    { name: "JWT Tokens", color: "yellow" },
    { name: "Private Keys", color: "red" },
    { name: "SSH Keys", color: "gray" },
    { name: "Azure", color: "blue" },
    { name: "Firebase", color: "orange" },
    { name: "Supabase", color: "green" },
    { name: "+60 more", color: "green-bright" },
  ];

  const techStack = [
    { name: "React", color: "cyan" },
    { name: "FastAPI", color: "green" },
    { name: "PostgreSQL", color: "blue" },
    { name: "Tailwind CSS", color: "cyan" },
    { name: "GitHub OAuth API", color: "purple" },
    { name: "Stripe", color: "yellow" },
  ];

  const getBadgeClasses = (color) => {
    const colorMap = {
      "orange": "bg-orange-500/20 text-orange-400 border-orange-500/30 hover:bg-orange-500/30",
      "purple": "bg-purple-500/20 text-purple-400 border-purple-500/30 hover:bg-purple-500/30",
      "blue": "bg-blue-500/20 text-blue-400 border-blue-500/30 hover:bg-blue-500/30",
      "green": "bg-emerald-500/20 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/30",
      "red": "bg-red-500/20 text-red-400 border-red-500/30 hover:bg-red-500/30",
      "teal": "bg-teal-500/20 text-teal-400 border-teal-500/30 hover:bg-teal-500/30",
      "indigo": "bg-indigo-500/20 text-indigo-400 border-indigo-500/30 hover:bg-indigo-500/30",
      "yellow": "bg-yellow-500/20 text-yellow-400 border-yellow-500/30 hover:bg-yellow-500/30",
      "gray": "bg-gray-500/20 text-gray-400 border-gray-500/30 hover:bg-gray-500/30",
      "green-bright": "bg-green-500/20 text-green-400 border-green-500/30 hover:bg-green-500/30",
      "cyan": "bg-cyan-500/20 text-cyan-400 border-cyan-500/30 hover:bg-cyan-500/30",
    };
    return colorMap[color] || "bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700";
  };

  return (
    <div className="min-h-screen bg-black relative overflow-hidden">
      <MatrixRain />
      <div className="scanlines pointer-events-none" />
      <div className="cyber-grid-bg" />

      <div className="relative z-10">
        {/* Header */}
        <header className="container mx-auto px-6 py-4 slide-up">
          <div className="flex items-center justify-between px-10">
            <Link to="/" className="flex items-center gap-2 group cursor-pointer">
              <Shield className="h-8 w-8 text-cyan-400 group-hover:drop-shadow-[0_0_8px_rgba(34,211,238,0.8)] transition-all" />
              <span className="text-xl font-bold text-cyan-400 glitch-text" data-text="GitKeeper">GitKeeper</span>
            </Link>
            <div className="flex items-center gap-4">
              <Link
                to="/"
                className="text-gray-400 hover:text-cyan-400 text-sm transition-colors"
              >
                Home
              </Link>
              <Button
                onClick={() => navigate('/')}
                className="border-cyan-500/50 bg-cyan-950/80 text-gray-300 hover:bg-gray-800 hover:text-white"
                variant="outline"
              >
                Get Started
              </Button>
            </div>
          </div>
        </header>

        <div className="container mx-auto px-6 py-12">
          {/* Hero Section */}
          <div className="text-center mb-16 slide-up slide-up-delay-1">
            <Shield className="h-20 w-20 text-cyan-400 mx-auto mb-6" />
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
              About <span className="text-cyan-400 glitch-text" data-text="GitKeeper">GitKeeper</span>
            </h1>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto">
              A modern security scanning tool designed to help developers detect{" "}
              <span className="text-cyan-400 glitch-text" data-text="exposed secrets">exposed secrets</span>{" "}
              in their GitHub repositories before they become security vulnerabilities.
            </p>
          </div>

          {/* Feature Cards */}
          <section className="mb-16 slide-up slide-up-delay-2">
            <div className="text-center mb-10">
              <h2 className="text-3xl font-bold text-white mb-2">
                <span className="text-cyan-400">[</span> Main Features <span className="text-cyan-400">]</span>
              </h2>
              <p className="text-gray-500">Powerful tools to keep your secrets safe</p>
            </div>

            <div className="grid md:grid-cols-3 gap-6 max-w-6xl mx-auto">
              {/* Deep Scanning */}
              <div className="feature-card bg-gray-900/50 border border-cyan-500/35 rounded-lg p-6 hover:border-cyan-500">
                <div className="flex gap-1.5 mb-4">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                </div>
                <Search className="h-8 w-8 text-cyan-400 mb-4" />
                <h3 className="text-cyan-400 font-semibold mb-2">Deep Scanning</h3>
                <p className="text-gray-500 text-sm">
                  Regex-based pattern matching for AWS, GitHub, Stripe, Google API keys and more.
                </p>
              </div>

              {/* Read-Only Access */}
              <div className="feature-card bg-gray-900/50 border border-yellow-500/35 rounded-lg p-6 hover:border-yellow-500">
                <div className="flex gap-1.5 mb-4">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                </div>
                <Lock className="h-8 w-8 text-yellow-400 mb-4" />
                <h3 className="text-yellow-400 font-semibold mb-2">Read-Only Access</h3>
                <p className="text-gray-500 text-sm">
                  Zero write access. Your codebase remains completely untouched.
                </p>
              </div>

              {/* Instant Alerts */}
              <div className="feature-card bg-gray-900/50 border border-green-500/35 rounded-lg p-6 hover:border-green-500">
                <div className="flex gap-1.5 mb-4">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                </div>
                <Bell className="h-8 w-8 text-green-400 mb-4" />
                <h3 className="text-green-400 font-semibold mb-2">Instant Alerts</h3>
                <p className="text-gray-500 text-sm">
                  Immediate threat notifications when vulnerabilities are detected.
                </p>
              </div>

              {/* Webhook - Auto Scan */}
              <div className="feature-card bg-gray-900/50 border border-purple-500/35 rounded-lg p-6 hover:border-purple-500">
                <div className="flex gap-1.5 mb-4">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                </div>
                <Webhook className="h-8 w-8 text-purple-400 mb-4" />
                <h3 className="text-purple-400 font-semibold mb-2">Webhook Scan</h3>
                <p className="text-gray-500 text-sm">
                  Auto-scan triggered on every push. Catch secrets before they go live.
                </p>
              </div>

              {/* Weekly Scan */}
              <div className="feature-card bg-gray-900/50 border border-red-500/35 rounded-lg p-6 hover:border-red-500">
                <div className="flex gap-1.5 mb-4">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                </div>
                <CalendarClock className="h-8 w-8 text-red-400 mb-4" />
                <h3 className="text-red-400 font-semibold mb-2">Weekly Scan</h3>
                <p className="text-gray-500 text-sm">
                  Scheduled deep scans every week. Never miss a leaked credential again.
                </p>
              </div>

              {/* Tier-based Feature */}
              <div className="feature-card bg-gray-900/50 border border-white/35 rounded-lg p-6 hover:border-white">
                <div className="flex gap-1.5 mb-4">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                </div>
                <CircleDollarSignIcon className="h-8 w-8 text-white/80 mb-4" />
                <h3 className="text-white/80 font-semibold mb-2">Tier-based Feature</h3>
                <p className="text-gray-500 text-sm">
                  Free tier available with essential features. Unlock pro and ultra tier for fully advanced capabilities.
                </p>
              </div>
            </div>
          </section>

          {/* Threat Signatures Section */}
          <section className="mb-16 slide-up slide-up-delay-3">
            <div className="text-center mb-10">
              <h2 className="text-3xl font-bold text-white mb-2">
                <span className="text-cyan-400">[</span> Threat Signatures <span className="text-cyan-400">]</span>
              </h2>
              <p className="text-gray-500">80+ secret patterns detected across multiple categories</p>
            </div>

            {/* Categories */}
            <div className="grid md:grid-cols-4 gap-4 max-w-4xl mx-auto mb-10">
              {categories.map((cat, i) => (
                <div key={i} className="category-card bg-gray-900/50 border border-gray-800 rounded-lg p-4 text-center">
                  <h4 className={`font-semibold mb-2 ${
                    i === 0 ? "text-cyan-400" :
                    i === 1 ? "text-purple-400" :
                    i === 2 ? "text-red-400" : "text-yellow-400"
                  }`}>{cat.title}</h4>
                  <p className="text-gray-500 text-xs">{cat.items}</p>
                </div>
              ))}
            </div>

            {/* Colorful Badges */}
            <div className="flex flex-wrap justify-center gap-2 max-w-4xl mx-auto">
              {badges.map((badge, i) => (
                <span
                  key={i}
                  className={`badge-item px-3 py-1 rounded-full text-xs font-medium border cursor-default transition-all duration-200 ${getBadgeClasses(badge.color)}`}
                >
                  {badge.name}
                </span>
              ))}
            </div>
          </section>

          {/* Tech Stack */}
          <section className="mb-16 slide-up slide-up-delay-4">
            <div className="text-center mb-8">
              <h2 className="flex items-center justify-center text-2xl font-bold text-white mb-2">
                <Code className="h-6 w-6 inline mr-2 text-cyan-400" />
                Built With
              </h2>
            </div>
            <div className="flex flex-wrap justify-center gap-3 max-w-2xl mx-auto">
              {techStack.map((tech, i) => (
                <span
                  key={i}
                  className={`badge-item px-4 py-2 rounded-lg text-sm font-medium border cursor-default transition-all duration-200 ${getBadgeClasses(tech.color)}`}
                >
                  {tech.name}
                </span>
              ))}
            </div>
          </section>

          {/* Creator Section */}
          <section className="max-w-2xl mx-auto mb-16 slide-up slide-up-delay-5">
            <div className="bg-gray-900/50 border border-cyan-400/30 rounded-lg p-8">
              <div className="flex items-center gap-2 text-cyan-400 mb-6">
                <User className="h-5 w-5" />
                <h3 className="font-semibold">Created By</h3>
              </div>
              <div className="flex flex-col md:flex-row items-center gap-6">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-cyan-400 to-purple-500 flex items-center justify-center text-3xl font-bold text-black shrink-0">
                  S
                </div>
                <div className="text-center md:text-left">
                  <h3 className="text-2xl font-bold text-white mb-2">
                    <span className="glitch-text" data-text="Sown0205">Sown0205</span> <span className="text-cyan-400">|</span> Spryzen
                  </h3>
                  <p className="text-gray-400 mb-4">
                    Full-stack developer passionate about cybersecurity and building tools
                    that help developers write more secure code.
                  </p>
                  <a
                    href="https://sown0205.vercel.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-cyan-400 text-black px-6 py-2 rounded font-semibold hover:bg-cyan-300 hover:shadow-[0_0_20px_rgba(34,211,238,0.5)] transition-all"
                  >
                    <Globe className="h-4 w-4" /> Visit Portfolio
                  </a>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="border-t border-white/25 mt-16">
          <div className="container flex items-center justify-center mx-auto px-6 py-6">
            <p className="text-white/80 text-sm">
              GitKeeper v1.0 - Protect your repo secrets. By <span className="text-cyan-400 glitch-text" data-text="Sown0205"><a href="https://sown0205.vercel.app" target="_blank" rel="noopener noreferrer">Sown0205</a></span>
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default PublicAboutPage;
