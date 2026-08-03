/** Team roster for About Us — bios and photos. */

export interface TeamMember {
  id: string;
  name: string;
  photo: string;
  role: string;
  bio: string;
}

export const teamMembers: TeamMember[] = [
  {
    id: 'arpan',
    name: 'Arpan Savani',
    photo: '/team/arpan.jpg',
    role: 'Team Lead',
    bio: 'I am a senior at SFSU, and I am currently pursuing a degree in Computer Science. I am interested in software development and Product Management. I workout or watch movies in my free time.',
  },
  {
    id: 'chirayu',
    name: 'Chirayu Jain',
    photo: '/team/Chirayu.jpeg',
    role: 'Back-end Lead',
    bio: "I'm a Computer Science student at San Francisco State University focused on backend development and scalable systems. I build applications using Java, Spring Boot, Node.js, and PostgreSQL, and I'm especially interested in distributed systems and AI-driven solutions.",
  },
  {
    id: 'diya',
    name: 'Diya Tamrakar',
    photo: '/team/diya.jpg',
    role: 'Front-end Developer',
    bio: "Hi, I'm Diya Tamrakar, a senior at San Francisco State University majoring in Computer Science with a minor in Design (Visual Communications). I'm interested in pursuing a career in UI/UX, where I can combine technical problem-solving with visual design. Working in game development would be a dream role, blending creativity, interaction design, and technology.",
  },
  {
    id: 'galo',
    name: 'Galo Reyes',
    photo: '/team/galo.jpeg',
    role: 'Front-end/Back-end Developer',
    bio: "Hi, I'm Galo Reyes, a Computer Science student at San Francisco State University. I work as a dental assistant and I'm passionate about building software solutions that solve real-world problems. For this project I want to contribute as much as possible to help my team.",
  },
  {
    id: 'huy',
    name: 'Huy Luong',
    photo: '/team/huy.jpeg',
    role: 'Front-end Lead',
    bio: 'I am in charge of designing and developing responsive user interface/user experience (UI/UX) and ensuring cross-browser compatibility for our team project. My career interests span game development, UI/UX, and artificial intelligence. I enjoy listening to R&B music, photography, and watching horror movies.',
  },
  {
    id: 'issa',
    name: 'Issa Areja',
    photo: '/team/issa.jpeg',
    role: 'GitHub Lead',
    bio: "I am a Computer Science student at San Francisco State University with a focus on cybersecurity and data science. I served eight years in the U.S. Navy, where I gained experience managing complex systems and high-stakes operations. For this project, I am serving as the GitHub lead. If I'm not scrolling on Reddit, I unwind by playing video games and spending time with my three dogs.",
  },
  {
    id: 'yulin',
    name: 'Yulin Zhang',
    photo: '/team/yulin.jpeg',
    role: 'Back-end Developer',
    bio: 'I am responsible for database system design and backend development for our team. My long-term goal is to pursue a career in data science, with a focus on drug discovery. Outside of technology, I enjoy swimming and playing the piano.',
  },
];

export function getTeamMemberById(id: string): TeamMember | undefined {
  return teamMembers.find((m) => m.id === id);
}
