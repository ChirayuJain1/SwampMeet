import React from 'react';
import { useParams, useNavigate } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { Button } from '../components/ui/button';
import { getTeamMemberById } from '../data/team';
import { navigateBackWithFallback } from '../utils/navigation';

const MemberProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const member = id ? getTeamMemberById(id) : undefined;
  const navigateBackToTeam = () => {
    navigateBackWithFallback(navigate, '/about', { fallbackState: { fromMemberProfile: true } });
  };

  if (!member) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Member Not Found</h2>
        <Button variant="outline" onClick={navigateBackToTeam}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to About Us
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Button
        variant="ghost"
        onClick={navigateBackToTeam}
        className="mb-8 text-purple-600 hover:text-purple-700"
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Team
      </Button>

      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="md:flex">
          <div className="md:w-1/3 min-h-[280px] md:min-h-0">
            <img
              src={member.photo}
              alt={member.name}
              className="w-full h-full min-h-[280px] md:min-h-full object-cover object-top"
            />
          </div>
          <div className="p-8 md:w-2/3">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">{member.name}</h1>
            <p className="text-lg text-purple-600 mb-4">{member.role}</p>
            <p className="text-gray-600">{member.bio}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MemberProfile;
