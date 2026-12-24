import React from "react";
import { Link } from "react-router-dom";
import { Mail, ArrowRight, ArrowUpRight, CheckCircle2, Clock, MapPin } from "lucide-react";
import Button from "../ui/Button";

const highlights = [
  "Free for job seekers",
  "200+ verified employers",
  "Skill-matched opportunities",
];

const Contact = () => {
  return (
    <section id="contact" className="section-padding bg-gray-900 border-t border-gray-800">
      <div className="max-w-[90rem] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-2 gap-10 lg:gap-16 items-center">
          {/* Left Column: CTA & Value Proposition */}
          <div className="text-white space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-600/15 border border-primary-500/25 text-primary-400 text-xs font-semibold uppercase tracking-wider">
              Get Started Today
            </div>

            <div className="space-y-4">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.15]">
                Ready to Start Your Journey?
              </h2>
              <p className="text-gray-300 text-base sm:text-lg leading-relaxed max-w-xl">
                Join thousands of seekers and companies already using Skills2Career to build the future of work in Sri Lanka.
              </p>
            </div>

            <ul className="flex flex-wrap gap-x-6 gap-y-2.5 pt-1">
              {highlights.map((item) => (
                <li key={item} className="inline-flex items-center gap-2 text-sm text-gray-300">
                  <CheckCircle2 className="w-4 h-4 text-primary-400 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-col sm:flex-row gap-3.5 pt-2">
              <Link to="/role-select" className="w-full sm:w-auto">
                <Button
                  variant="primary"
                  className="w-full sm:w-auto px-7 py-3 text-base font-semibold bg-primary-600 hover:bg-primary-500 text-white border-none"
                >
                  Register Now <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
              <a href="mailto:support@skills2career.lk" className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto px-7 py-3 text-base font-medium border-gray-700 text-gray-200 hover:bg-gray-800 hover:text-white hover:border-gray-600"
                >
                  Contact Sales
                </Button>
              </a>
            </div>
          </div>

          {/* Right Column: Direct Support Card */}
          <div className="bg-gray-800/60 rounded-2xl p-6 sm:p-8 lg:p-10 border border-gray-700/80 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="bg-primary-600/15 border border-primary-500/25 p-3 rounded-xl shrink-0">
                  <Mail className="w-6 h-6 text-primary-400" />
                </div>
                <div>
                  <h3 className="text-white font-semibold text-lg">Email Us</h3>
                  <p className="text-gray-400 text-sm">Direct support for seekers &amp; employers</p>
                </div>
              </div>
            </div>

            <a
              href="mailto:support@skills2career.lk"
              className="group flex items-center justify-between gap-3 p-4 rounded-xl bg-gray-900/70 border border-gray-700/70 hover:border-primary-500/60 transition-colors"
            >
              <span className="text-lg sm:text-xl lg:text-2xl font-bold text-white group-hover:text-primary-400 transition-colors break-all">
                support@careerbridge.lk
              </span>
              <ArrowUpRight className="w-5 h-5 text-gray-400 group-hover:text-primary-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </a>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-700/70">
              <div className="flex items-center gap-3 text-sm text-gray-300">
                <Clock className="w-4 h-4 text-primary-400 shrink-0" />
                <span>Replies within 24 hours</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-gray-300">
                <MapPin className="w-4 h-4 text-primary-400 shrink-0" />
                <span>Sri Lanka</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
