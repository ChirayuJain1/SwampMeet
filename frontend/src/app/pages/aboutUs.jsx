import React, { useRef } from 'react';
import { Link } from 'react-router';
import { teamMembers } from '../data/team';

const ABOUT_SCROLL_POSITION_KEY = 'about-scroll-position';

const AboutUs = () => {
  const hasRestoredAboutScrollRef = useRef(false);

  // Restore scroll when returning from a member profile (POP or fallback navigate).
  React.useLayoutEffect(() => {
    if (hasRestoredAboutScrollRef.current) return;

    const raw = sessionStorage.getItem(ABOUT_SCROLL_POSITION_KEY);
    if (!raw) {
      hasRestoredAboutScrollRef.current = true;
      return;
    }

    const y = parseInt(raw, 10);
    const scrollY = Number.isNaN(y) ? 0 : y;
    const apply = () => window.scrollTo(0, scrollY);
    apply();
    let innerRaf;
    const outerRaf = requestAnimationFrame(() => {
      apply();
      innerRaf = requestAnimationFrame(() => {
        apply();
        sessionStorage.removeItem(ABOUT_SCROLL_POSITION_KEY);
        hasRestoredAboutScrollRef.current = true;
      });
    });
    return () => {
      cancelAnimationFrame(outerRaf);
      if (innerRaf != null) cancelAnimationFrame(innerRaf);
    };
  }, []);

  const handleMemberClick = () => {
    sessionStorage.setItem(ABOUT_SCROLL_POSITION_KEY, window.scrollY.toString());
  };

  return (
    <div className="min-h-screen">
      {/* Page header banner */}
      <div className="bg-gradient-to-r from-[#442C8B] to-[#2E1D6A] text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-center">
          <h1 className="text-4xl font-bold tracking-tight mb-3">Meet the Team</h1>
          <p className="text-[#B1A5D0] max-w-2xl mx-auto leading-relaxed">
            We are a team of dedicated SFSU students building CSC 648-848 Software Engineering Project.
            Our mission is to create a seamless marketplace experience for the SFSU community.
          </p>
          <div className="mt-4 inline-block border-t-2 border-[#DCAE27] w-16" />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <p className="text-sm text-[#442C8B] font-medium tracking-wide uppercase text-center mb-8">
          Click a member to view their bio
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {teamMembers.map((member) => (
            <Link
              key={member.id}
              to={`/about/${member.id}`}
              onClick={handleMemberClick}
              className="group bg-white rounded-xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden border border-white hover:border-[#442C8B]/20"
            >
              <div className="h-1 bg-gradient-to-r from-[#442C8B] to-[#DCAE27]" />
              <div className="aspect-square overflow-hidden bg-gray-100">
                <img
                  src={member.photo}
                  alt={member.name}
                  width={400}
                  height={400}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-4 text-center">
                <h2 className="font-semibold text-gray-900 mb-1">{member.name}</h2>
                <p className="text-sm text-[#442C8B] font-medium">{member.role}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AboutUs;
