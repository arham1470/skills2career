require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const CompanyProfile = require("../models/CompanyProfile");
const SeekerProfile = require("../models/SeekerProfile");
const Internship = require("../models/Internship");
const Application = require("../models/Application");
const Institution = require("../models/Institution");
const Course = require("../models/Course");
const { seedCareerPathwayData } = require("../utils/seedCareerPathway");
const Interview = require("../models/Interview");
const Notification = require("../models/Notification");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");

const employers = [
  {
    email: "employer1@test.com",
    password: "Test@123",
    company: {
      companyName: "TechNova Solutions",
      industry: "Information Technology",
      description: "A leading IT solutions provider specializing in web and mobile applications.",
      website: "https://technova.test",
      contactEmail: "hr@technova.test",
      contactPhone: "0112345678",
      location: "Colombo",
    },
    internships: [
      {
        title: "Frontend Developer Intern",
        category: "Software Development",
        location: "Colombo",
        mode: "Hybrid",
        salaryMin: 30000,
        salaryMax: 50000,
        coreSkills: ["React", "JavaScript", "HTML", "CSS"],
        additionalSkills: ["TypeScript", "Tailwind CSS"],
        description: "Work on modern web UIs using React and Tailwind CSS.",
        responsibilities: "Build and maintain frontend components, collaborate with designers.",
        status: "Active",
      },
      {
        title: "Backend Developer Intern",
        category: "Software Development",
        location: "Colombo",
        mode: "On-site",
        salaryMin: 35000,
        salaryMax: 55000,
        coreSkills: ["Node.js", "Express", "MongoDB"],
        additionalSkills: ["REST API", "Docker"],
        description: "Develop and maintain server-side applications using Node.js.",
        responsibilities: "Build APIs, manage databases, write unit tests.",
        status: "Active",
      },
      {
        title: "UI/UX Design Intern",
        category: "Design",
        location: "Colombo",
        mode: "Remote",
        salaryMin: 25000,
        salaryMax: 40000,
        coreSkills: ["Figma", "Adobe XD", "UI Design"],
        additionalSkills: ["Prototyping", "User Research"],
        description: "Design intuitive interfaces for web and mobile products.",
        responsibilities: "Create wireframes, prototypes, and design systems.",
        status: "Active",
      },
      {
        title: "QA Engineering Intern",
        category: "Quality Assurance",
        location: "Colombo",
        mode: "On-site",
        salaryMin: 28000,
        salaryMax: 42000,
        coreSkills: ["Manual Testing", "Selenium", "Test Cases"],
        additionalSkills: ["JIRA", "Agile"],
        description: "Ensure product quality through manual and automated testing.",
        responsibilities: "Write test cases, perform regression testing, report bugs.",
        status: "Active",
      },
    ],
  },
  {
    email: "employer2@test.com",
    password: "Test@123",
    company: {
      companyName: "GreenLeaf Marketing",
      industry: "Digital Marketing",
      description: "Creative digital marketing agency helping brands grow online.",
      website: "https://greenleaf.test",
      contactEmail: "careers@greenleaf.test",
      contactPhone: "0119876543",
      location: "Kandy",
    },
    internships: [
      {
        title: "Digital Marketing Intern",
        category: "Marketing",
        location: "Kandy",
        mode: "Hybrid",
        salaryMin: 20000,
        salaryMax: 35000,
        coreSkills: ["SEO", "Social Media Marketing", "Google Analytics"],
        additionalSkills: ["Content Writing", "Canva"],
        description: "Plan and execute digital marketing campaigns across platforms.",
        responsibilities: "Manage social media, run ads, analyze campaign metrics.",
        status: "Active",
      },
      {
        title: "Content Writer Intern",
        category: "Marketing",
        location: "Kandy",
        mode: "Remote",
        salaryMin: 18000,
        salaryMax: 30000,
        coreSkills: ["Content Writing", "Copywriting", "SEO Writing"],
        additionalSkills: ["WordPress", "Grammarly"],
        description: "Create engaging blog posts, articles, and social media content.",
        responsibilities: "Write SEO-optimized content, proofread, maintain content calendar.",
        status: "Active",
      },
      {
        title: "Graphic Design Intern",
        category: "Design",
        location: "Kandy",
        mode: "On-site",
        salaryMin: 22000,
        salaryMax: 38000,
        coreSkills: ["Adobe Photoshop", "Illustrator", "Canva"],
        additionalSkills: ["Video Editing", "Branding"],
        description: "Design visuals for social media, ads, and branding materials.",
        responsibilities: "Create graphics, maintain brand consistency, support campaigns.",
        status: "Active",
      },
      {
        title: "Data Analyst Intern",
        category: "Data Science",
        location: "Kandy",
        mode: "Remote",
        salaryMin: 30000,
        salaryMax: 50000,
        coreSkills: ["Python", "SQL", "Excel"],
        additionalSkills: ["Power BI", "Tableau"],
        description: "Analyze marketing data to derive actionable business insights.",
        responsibilities: "Build dashboards, run queries, prepare reports.",
        status: "Active",
      },
    ],
  },
  {
    email: "employer3@test.com",
    password: "Test@123",
    company: {
      companyName: "BuildRight Engineering",
      industry: "Engineering & Construction",
      description: "A civil engineering firm focused on sustainable infrastructure projects.",
      website: "https://buildright.test",
      contactEmail: "jobs@buildright.test",
      contactPhone: "0117654321",
      location: "Galle",
    },
    internships: [
      {
        title: "Civil Engineering Intern",
        category: "Engineering",
        location: "Galle",
        mode: "On-site",
        salaryMin: 25000,
        salaryMax: 40000,
        coreSkills: ["AutoCAD", "Structural Analysis", "Site Management"],
        additionalSkills: ["Revit", "MS Project"],
        description: "Assist in designing and supervising construction projects.",
        responsibilities: "Draft plans, conduct site visits, assist project managers.",
        status: "Active",
      },
      {
        title: "Project Coordinator Intern",
        category: "Management",
        location: "Galle",
        mode: "Hybrid",
        salaryMin: 22000,
        salaryMax: 38000,
        coreSkills: ["Project Management", "MS Office", "Communication"],
        additionalSkills: ["Trello", "Time Management"],
        description: "Support project coordination and scheduling activities.",
        responsibilities: "Track timelines, coordinate teams, prepare status reports.",
        status: "Active",
      },
      {
        title: "Environmental Analyst Intern",
        category: "Engineering",
        location: "Galle",
        mode: "On-site",
        salaryMin: 24000,
        salaryMax: 40000,
        coreSkills: ["Environmental Science", "GIS", "Data Collection"],
        additionalSkills: ["Report Writing", "Field Research"],
        description: "Conduct environmental impact assessments for construction projects.",
        responsibilities: "Collect field data, analyze environmental factors, write reports.",
        status: "Closed",
      },
      {
        title: "Full Stack Developer Intern",
        category: "Software Development",
        location: "Galle",
        mode: "Remote",
        salaryMin: 35000,
        salaryMax: 55000,
        coreSkills: ["React", "Node.js", "MongoDB", "Express"],
        additionalSkills: ["Git", "REST API"],
        description: "Build internal tools and dashboards for project tracking.",
        responsibilities: "Develop full-stack features, fix bugs, write documentation.",
        status: "Active",
      },
    ],
  },
  {
    email: "employer4@test.com",
    password: "Test@123",
    verified: false,
    company: {
      companyName: "CloudMint Labs",
      industry: "Information Technology",
      description: "A startup building cloud-native SaaS products. Awaiting admin verification for demo testing.",
      website: "https://cloudmint.test",
      contactEmail: "hello@cloudmint.test",
      contactPhone: "0114567890",
      location: "Colombo",
    },
    internships: [
      {
        title: "Mobile App Developer Intern",
        category: "Software Development",
        location: "Colombo",
        mode: "Remote",
        salaryMin: 30000,
        salaryMax: 45000,
        coreSkills: ["React Native", "JavaScript", "REST API"],
        additionalSkills: ["TypeScript", "Firebase"],
        description: "Build cross-platform mobile applications using React Native.",
        responsibilities: "Develop mobile screens, integrate APIs, test on devices.",
        status: "Draft",
      },
    ],
  },
];

const seekers = [
  {
    email: "seeker1@test.com",
    password: "Test@123",
    profile: {
      fullName: "Amal Perera",
      phone: "0771234567",
      address: "45 Galle Road, Colombo 03",
      profileTitle: "Aspiring Software Developer",
      summary: "A motivated computer science undergraduate with hands-on experience in React, Node.js and Python. Passionate about building web applications.",
      availability: "Immediate",
      skills: ["JavaScript", "React", "Node.js", "Python", "MongoDB", "HTML", "CSS"],
      coreSkills: ["React", "Node.js", "JavaScript"],
      additionalSkills: ["TypeScript", "Git", "Docker", "REST API"],
      languages: [
        { language: "English", level: "Fluent" },
        { language: "Sinhala", level: "Native" },
      ],
      education: [
        {
          institution: "University of Colombo",
          qualificationLevel: "BSc Computer Science",
          description: "Specializing in Software Engineering",
          startDate: "2022-10",
          endDate: "2026-06",
          current: true,
        },
      ],
      experience: [
        {
          company: "Freelance",
          role: "Web Developer",
          description: "Built portfolio websites and small business sites using React.",
          startDate: "2024-01",
          endDate: "2024-12",
          current: false,
        },
      ],
      preferences: {
        categories: ["Software Development", "Data Science"],
        workingMode: ["Remote", "Hybrid"],
        expectedSalary: "40000",
        preferredLocations: ["Colombo", "Remote"],
      },
    },
    applyTo: [
      { index: 0, status: "Shortlisted" },
      { index: 1, status: "Pending" },
      { index: 7, status: "Rejected" },
      { index: 11, status: "Selected" },
    ],
  },
  {
    email: "seeker2@test.com",
    password: "Test@123",
    profile: {
      fullName: "Kavindi Silva",
      phone: "0789876543",
      address: "12 Temple Street, Kandy",
      profileTitle: "Creative Designer & Marketing Enthusiast",
      summary: "Design-focused graduate skilled in UI/UX, graphic design and digital marketing. Eager to contribute creative solutions.",
      availability: "1 Week",
      skills: ["Figma", "Adobe Photoshop", "Illustrator", "Canva", "SEO", "Social Media Marketing"],
      coreSkills: ["Figma", "Adobe Photoshop", "UI Design"],
      additionalSkills: ["Canva", "Content Writing", "Video Editing"],
      languages: [
        { language: "English", level: "Fluent" },
        { language: "Sinhala", level: "Native" },
        { language: "Tamil", level: "Basic" },
      ],
      education: [
        {
          institution: "University of Peradeniya",
          qualificationLevel: "BA in Design",
          description: "Specializing in Visual Communication",
          startDate: "2021-09",
          endDate: "2025-06",
          current: false,
        },
      ],
      experience: [
        {
          company: "Creative Hub Agency",
          role: "Graphic Design Trainee",
          description: "Created social media graphics and marketing materials.",
          startDate: "2024-06",
          endDate: "2024-12",
          current: false,
        },
      ],
      preferences: {
        categories: ["Design", "Marketing"],
        workingMode: ["On-site", "Hybrid"],
        expectedSalary: "30000",
        preferredLocations: ["Kandy", "Colombo"],
      },
    },
    applyTo: [
      { index: 2, status: "Selected" },
      { index: 4, status: "Shortlisted" },
      { index: 5, status: "Pending" },
      { index: 6, status: "Rejected" },
    ],
  },
  {
    email: "seeker3@test.com",
    password: "Test@123",
    profile: {
      fullName: "Nimal Fernando",
      phone: "0712345678",
      address: "78 Kandy Road, Kurunegala",
      profileTitle: "Backend & Data Enthusiast",
      summary: "IT graduate with a strong interest in backend development, APIs and data analysis. Comfortable working with Node.js, Python and SQL.",
      availability: "1 Month",
      skills: ["Node.js", "Express", "MongoDB", "Python", "SQL", "Git"],
      coreSkills: ["Node.js", "Express", "MongoDB"],
      additionalSkills: ["REST API", "Docker", "Python"],
      languages: [
        { language: "English", level: "Fluent" },
        { language: "Sinhala", level: "Native" },
      ],
      education: [
        {
          institution: "University of Moratuwa",
          qualificationLevel: "BSc Information Technology",
          description: "Focused on software engineering and databases",
          startDate: "2021-10",
          endDate: "2025-06",
          current: false,
        },
      ],
      experience: [
        {
          company: "CodeCraft Labs",
          role: "Software Engineering Intern",
          description: "Developed REST APIs with Node.js and wrote database queries.",
          startDate: "2024-06",
          endDate: "2024-12",
          current: false,
        },
      ],
      preferences: {
        categories: ["Software Development", "Data Science"],
        workingMode: ["On-site", "Remote"],
        expectedSalary: "45000",
        preferredLocations: ["Colombo"],
      },
    },
    applyTo: [
      { index: 1, status: "Shortlisted" },
      { index: 7, status: "Pending" },
      { index: 11, status: "Pending" },
    ],
  },
  {
    email: "seeker4@test.com",
    password: "Test@123",
    profile: {
      fullName: "Tharushi Jayawardena",
      phone: "0763456789",
      address: "22 Lake Road, Negombo",
      profileTitle: "QA Engineer & Frontend Learner",
      summary: "Detail-oriented IT undergraduate with hands-on QA testing experience and an interest in frontend development.",
      availability: "Immediate",
      skills: ["Manual Testing", "Selenium", "Test Cases", "JIRA", "React", "JavaScript", "HTML", "CSS"],
      coreSkills: ["Manual Testing", "Selenium", "Test Cases"],
      additionalSkills: ["React", "JavaScript", "HTML", "CSS"],
      languages: [
        { language: "English", level: "Fluent" },
        { language: "Sinhala", level: "Native" },
      ],
      education: [
        {
          institution: "SLIIT",
          qualificationLevel: "BSc Information Technology",
          description: "Currently in final year",
          startDate: "2022-09",
          endDate: "2026-06",
          current: true,
        },
      ],
      experience: [
        {
          company: "SoftBridge (Pvt) Ltd",
          role: "QA Intern",
          description: "Created test cases and performed regression testing on web apps.",
          startDate: "2024-07",
          endDate: "2024-12",
          current: false,
        },
      ],
      preferences: {
        categories: ["Quality Assurance", "Software Development"],
        workingMode: ["On-site", "Hybrid"],
        expectedSalary: "35000",
        preferredLocations: ["Colombo", "Negombo"],
      },
    },
    applyTo: [
      { index: 0, status: "Pending" },
      { index: 2, status: "Pending" },
      { index: 3, status: "Selected" },
    ],
  },
  {
    email: "seeker5@test.com",
    password: "Test@123",
    profile: {
      fullName: "Dinuka Rajapaksha",
      phone: "0778765432",
      address: "5 Hill Street, Kandy",
      profileTitle: "Aspiring Digital Marketer",
      summary: "Fresh graduate looking to start a career in digital marketing and social media content.",
      availability: "Immediate",
      skills: ["Social Media Marketing", "Canva", "Content Writing"],
      coreSkills: ["Social Media Marketing"],
      additionalSkills: ["Canva", "Content Writing"],
      languages: [
        { language: "English", level: "Intermediate" },
        { language: "Sinhala", level: "Native" },
      ],
      education: [],
      experience: [],
      preferences: {
        categories: ["Marketing"],
        workingMode: ["Remote", "Hybrid"],
        expectedSalary: "25000",
        preferredLocations: ["Kandy", "Remote"],
      },
    },
    applyTo: [
      { index: 4, status: "Pending" },
      { index: 6, status: "Pending" },
    ],
  },
];

// ============ CAREER PATHWAY SEED DATA ============
const careerPathwayInstitutions = [
  {
    name: "BCAS Campus",
    location: "Kandy, Sri Lanka",
    type: "college",
    website: "https://bcas.lk",
    image: "https://images.unsplash.com/photo-1562774053-701939374585?w=800&q=80",
  },
  {
    name: "ESOFT Metro Campus",
    location: "Colombo, Sri Lanka",
    type: "institute",
    website: "https://esoft.lk",
    image: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=800&q=80",
  },
  {
    name: "ICBT Campus",
    location: "Colombo, Sri Lanka",
    type: "college",
    website: "https://icbt.lk",
    image: "https://images.unsplash.com/photo-1541339907198-e08756dedf03?w=800&q=80",
  },
  {
    name: "SLIIT",
    location: "Malabe, Sri Lanka",
    type: "university",
    website: "https://sliit.lk",
    image: "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=800&q=80",
  },
  {
    name: "NSBM Green University",
    location: "Homagama, Sri Lanka",
    type: "university",
    website: "https://nsbm.ac.lk",
    image: "https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&q=80",
  },
  {
    name: "University of Colombo",
    location: "Colombo, Sri Lanka",
    type: "university",
    website: "https://cmb.ac.lk",
    image: "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=800&q=80",
  },
  {
    name: "IIT - Informatics Institute of Technology",
    location: "Colombo, Sri Lanka",
    type: "institute",
    website: "https://iit.ac.lk",
    image: "https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&q=80",
  },
  {
    name: "APIIT Sri Lanka",
    location: "Colombo, Sri Lanka",
    type: "institute",
    website: "https://apiit.lk",
    image: "https://images.unsplash.com/photo-1592280771886-63e4ab5e5797?w=800&q=80",
  },
  {
    name: "General Sir John Kotelawala Defence University",
    location: "Ratmalana, Sri Lanka",
    type: "university",
    website: "https://kdu.ac.lk",
    image: "https://images.unsplash.com/photo-1576495199011-eb94736d05d6?w=800&q=80",
  },
  {
    name: "Royal Institute Colombo",
    location: "Colombo, Sri Lanka",
    type: "institute",
    website: "https://royalinstitute.org",
    image: "https://images.unsplash.com/photo-1509062522246-3755977927d7?w=800&q=80",
  },
  {
    name: "University of Moratuwa",
    location: "Moratuwa, Sri Lanka",
    type: "university",
    website: "https://uom.lk",
    image: "https://images.unsplash.com/photo-1562774053-701939374585?w=800&q=80",
  },
  {
    name: "University of Peradeniya",
    location: "Peradeniya, Kandy, Sri Lanka",
    type: "university",
    website: "https://pdn.ac.lk",
    image: "https://images.unsplash.com/photo-1541339907198-e08756dedf03?w=800&q=80",
  },
  {
    name: "NIBM - National Institute of Business Management",
    location: "Colombo, Sri Lanka",
    type: "institute",
    website: "https://nibm.lk",
    image: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=800&q=80",
  },
  {
    name: "SLIATE - Sri Lanka Institute of Advanced Technological Education",
    location: "Colombo, Sri Lanka",
    type: "polytechnic",
    website: "https://sliate.ac.lk",
    image: "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=800&q=80",
  },
  {
    name: "CINEC Campus",
    location: "Malabe, Sri Lanka",
    type: "college",
    website: "https://cinec.edu",
    image: "https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&q=80",
  },
  {
    name: "University of Kelaniya",
    location: "Kelaniya, Sri Lanka",
    type: "university",
    website: "https://kln.ac.lk",
    image: "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=800&q=80",
  },
];

// Default Sri Lankan course metadata so every demo course has complete details.
const careerPathwayCourseDefaults = {
  Foundation: {
    slqfLevel: 1,
    credits: 30,
    mediumOfInstruction: ["English"],
    studyMode: "Full-time",
    fees: "LKR 85,000",
  },
  Certificate: {
    slqfLevel: 1,
    nvqLevel: 3,
    credits: 30,
    mediumOfInstruction: ["English"],
    studyMode: "Part-time",
    fees: "LKR 60,000",
  },
  Diploma: {
    slqfLevel: 3,
    nvqLevel: 4,
    credits: 60,
    mediumOfInstruction: ["English"],
    studyMode: "Full-time",
    fees: "LKR 150,000",
  },
  HND: {
    slqfLevel: 4,
    nvqLevel: 5,
    credits: 120,
    mediumOfInstruction: ["English"],
    studyMode: "Full-time",
    fees: "LKR 240,000 per year",
  },
  Bachelor: {
    slqfLevel: 6,
    credits: 120,
    mediumOfInstruction: ["English"],
    studyMode: "Full-time",
    fees: "LKR 420,000 per year",
  },
  "Postgraduate Diploma": {
    slqfLevel: 8,
    credits: 30,
    mediumOfInstruction: ["English"],
    studyMode: "Hybrid",
    fees: "LKR 350,000",
  },
  Master: {
    slqfLevel: 9,
    credits: 60,
    mediumOfInstruction: ["English"],
    studyMode: "Part-time",
    fees: "LKR 600,000",
  },
  PhD: {
    slqfLevel: 11,
    mediumOfInstruction: ["English"],
    studyMode: "Full-time",
    fees: "Funded research studentship",
  },
};

function buildCareerPathwayCourses(institutions) {
  const institutionNames = new Map(
    institutions.map((institution) => [String(institution._id), institution.name])
  );
  const inst = (idx) => (institutions[idx] || institutions[idx % institutions.length])._id;

  const courses = [
    // BCAS Campus (0)
    { institution: institutions[0]._id, name: "HND in Computing", awardLevel: "HND", description: "Higher National Diploma in Computing with software development focus.", duration: "2 years", entryRequirements: { qualificationTypes: [], alStream: "Any", alPasses: 2, otherRequirements: "Pass in Mathematics at O/L" } },
    { institution: institutions[0]._id, name: "Diploma in Business Management", awardLevel: "Diploma", description: "Foundation diploma in business and management principles.", duration: "1 year", entryRequirements: { qualificationTypes: [], olPasses: 6, olMandatorySubjects: ["Mathematics", "English"] } },
    { institution: institutions[0]._id, name: "BSc (Hons) Business Management", awardLevel: "Bachelor", description: "UK degree in business management with 1 year top-up after HND.", duration: "1 year (top-up)", entryType: "Top-Up", entryRequirements: { qualificationTypes: ["HND", "Diploma"], qualificationNames: ["Pearson HND", "SLIATE HND", "NIBM Diploma", "BCAS Diploma"], gpa: 2.5, acceptedFields: ["Business / Management", "Any"], requiredField: "Business / Management", otherRequirements: "Completion of HND or equivalent" } },
    { institution: institutions[0]._id, name: "Foundation in IT", awardLevel: "Foundation", description: "Pre-HND foundation course for O/L qualified students.", duration: "6 months", entryRequirements: { qualificationTypes: [], olPasses: 5, olMandatorySubjects: ["Mathematics"] } },

    // ESOFT Metro Campus (1)
    { institution: institutions[1]._id, name: "Level 3 Diploma in Information Technology", awardLevel: "Diploma", description: "Entry-level IT diploma for O/L students. Leads to HND.", duration: "1 year", entryRequirements: { qualificationTypes: [], olPasses: 6, olMandatorySubjects: ["Mathematics", "English"] } },
    { institution: institutions[1]._id, name: "HND in Software Engineering", awardLevel: "HND", description: "Software engineering diploma with practical project work.", duration: "2 years", entryRequirements: { qualificationTypes: [], alStream: "Any", alPasses: 2, otherRequirements: "O/L Math pass required" } },
    { institution: institutions[1]._id, name: "Diploma in English", awardLevel: "Diploma", description: "Professional English diploma for career advancement.", duration: "6 months", entryRequirements: { qualificationTypes: [], olPasses: 6 } },
    { institution: institutions[1]._id, name: "BSc (Hons) Computer Science", awardLevel: "Bachelor", description: "UK honours degree in computer science.", duration: "3 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 3, acceptedFields: ["IT / Computing", "Engineering", "Any"], requiredField: "IT / Computing", otherRequirements: "A/L with 3 passes or foundation completion" } },

    // ICBT Campus (2)
    { institution: institutions[2]._id, name: "HND in Business Management", awardLevel: "HND", description: "Pearson HND in business with marketing and HR modules.", duration: "2 years", entryRequirements: { qualificationTypes: [], alStream: "Any", alPasses: 2 } },
    { institution: institutions[2]._id, name: "Diploma in Network Engineering", awardLevel: "Diploma", description: "Cisco and CompTIA aligned networking diploma.", duration: "1 year", entryRequirements: { qualificationTypes: [], olPasses: 6, olMandatorySubjects: ["Mathematics", "Science"] } },
    { institution: institutions[2]._id, name: "BSc (Hons) Information Technology", awardLevel: "Bachelor", description: "UK degree top-up programme after HND completion.", duration: "1 year", entryType: "Top-Up", entryRequirements: { qualificationTypes: ["HND", "Diploma"], qualificationNames: ["Pearson HND", "SLIATE HND", "NIBM Diploma", "ESOFT Diploma"], gpa: 2.5, acceptedFields: ["IT / Computing", "Software Engineering", "Any"], requiredField: "IT / Computing", otherRequirements: "HND in IT or Computing" } },
    { institution: institutions[2]._id, name: "Foundation Certificate", awardLevel: "Certificate", description: "Pre-university foundation for O/L qualified students.", duration: "8 months", entryRequirements: { qualificationTypes: [], olPasses: 5 } },

    // SLIIT (3)
    { institution: institutions[3]._id, name: "BSc (Hons) in Information Technology", awardLevel: "Bachelor", description: "Degree in IT with software engineering specialization.", duration: "4 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2, acceptedFields: ["IT / Computing", "Software Engineering", "Any"], requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream) or foundation" } },
    { institution: institutions[3]._id, name: "BSc (Hons) in Computer Systems & Network Engineering", awardLevel: "Bachelor", description: "Networking and systems engineering degree programme.", duration: "4 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2, acceptedFields: ["Engineering", "IT / Computing", "Any"], requiredField: "Engineering", otherRequirements: "3 passes in A/L (any stream) or foundation" } },
    { institution: institutions[3]._id, name: "Foundation in Information Technology", awardLevel: "Foundation", description: "SLIIT foundation for O/L qualified students to enter degree.", duration: "1 year", entryRequirements: { qualificationTypes: [], olPasses: 6, olMandatorySubjects: ["Mathematics", "English", "Science"] } },
    { institution: institutions[3]._id, name: "MSc in Information Technology", awardLevel: "Master", description: "Postgraduate degree for IT professionals.", duration: "2 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: ["Bachelor"], gpa: 3, acceptedFields: ["IT / Computing", "Software Engineering", "Any"], requiredField: "IT / Computing", otherRequirements: "Bachelor's degree in IT/Computing related field" } },

    // NSBM Green University (4)
    { institution: institutions[4]._id, name: "BSc (Hons) Computer Science", awardLevel: "Bachelor", description: "Computer science degree with AI and data science electives.", duration: "4 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2, acceptedFields: ["IT / Computing", "Software Engineering", "Any"], requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream)" } },
    { institution: institutions[4]._id, name: "BSc (Hons) Software Engineering", awardLevel: "Bachelor", description: "Software engineering degree with industry placement.", duration: "4 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2, acceptedFields: ["IT / Computing", "Software Engineering", "Any"], requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream)" } },
    { institution: institutions[4]._id, name: "Diploma in Management and IT", awardLevel: "Diploma", description: "Dual-focus diploma for O/L qualified students.", duration: "1 year", entryRequirements: { qualificationTypes: [], olPasses: 6, olMandatorySubjects: ["Mathematics", "English"] } },
    { institution: institutions[4]._id, name: "Foundation in Science and Technology", awardLevel: "Foundation", description: "Foundation programme for technology degree pathways.", duration: "1 year", entryRequirements: { qualificationTypes: [], olPasses: 5, olMandatorySubjects: ["Mathematics", "Science"] } },

    // University of Colombo (5)
    { institution: institutions[5]._id, name: "BSc in Information Systems", awardLevel: "Bachelor", description: "Public university degree in information systems.", duration: "3 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2.5, acceptedFields: ["IT / Computing", "Science", "Any"], requiredField: "IT / Computing", otherRequirements: "Good A/L results + UGC selection" } },
    { institution: institutions[5]._id, name: "BSc in Physical Science", awardLevel: "Bachelor", description: "Physical science degree with IT specialization.", duration: "3 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2.5, acceptedFields: ["Science", "Any"], requiredField: "Science", otherRequirements: "A/L Science stream with good results" } },
    { institution: institutions[5]._id, name: "Diploma in Library and Information Science", awardLevel: "Diploma", description: "Diploma for A/L qualified students in library science.", duration: "1 year", entryRequirements: { qualificationTypes: [], alStream: "Any", alPasses: 3 } },
    { institution: institutions[5]._id, name: "Certificate in Computer Science", awardLevel: "Certificate", description: "Certificate programme for O/L qualified students.", duration: "6 months", entryRequirements: { qualificationTypes: [], olPasses: 6, olMandatorySubjects: ["Mathematics"] } },

    // IIT (6)
    { institution: institutions[6]._id, name: "BEng (Hons) Software Engineering", awardLevel: "Bachelor", description: "Software engineering degree.", duration: "4 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2.5, acceptedFields: ["Engineering", "IT / Computing", "Any"], requiredField: "Engineering", otherRequirements: "3 passes in A/L (any stream) + IIT aptitude test" } },
    { institution: institutions[6]._id, name: "BSc (Hons) Computer Science", awardLevel: "Bachelor", description: "Computer science degree with cybersecurity specialization.", duration: "4 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2.5, acceptedFields: ["IT / Computing", "Software Engineering", "Any"], requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream)" } },
    { institution: institutions[6]._id, name: "Foundation Certificate in Higher Education", awardLevel: "Certificate", description: "Foundation for O/L students to enter IIT degree programmes.", duration: "1 year", entryRequirements: { qualificationTypes: [], olPasses: 6, olMandatorySubjects: ["Mathematics", "English"] } },
    { institution: institutions[6]._id, name: "HND in Computing", awardLevel: "HND", description: "Pearson HND in computing programme.", duration: "2 years", entryRequirements: { qualificationTypes: [], alStream: "Any", alPasses: 2 } },

    // APIIT Sri Lanka (7)
    { institution: institutions[7]._id, name: "BSc (Hons) Computer Science", awardLevel: "Bachelor", description: "Staffordshire University UK degree in computer science.", duration: "3 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2.5, acceptedFields: ["IT / Computing", "Software Engineering", "Any"], requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream) or APIIT foundation" } },
    { institution: institutions[7]._id, name: "BSc (Hons) Software Engineering", awardLevel: "Bachelor", description: "Software engineering degree with mobile app development focus.", duration: "3 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2.5, acceptedFields: ["IT / Computing", "Software Engineering", "Any"], requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream) or APIIT foundation" } },
    { institution: institutions[7]._id, name: "Foundation in IT", awardLevel: "Foundation", description: "Foundation programme for O/L students.", duration: "1 year", entryRequirements: { qualificationTypes: [], olPasses: 6, olMandatorySubjects: ["Mathematics", "English"] } },
    { institution: institutions[7]._id, name: "Diploma in Business Administration", awardLevel: "Diploma", description: "Business diploma for O/L qualified students.", duration: "1 year", entryRequirements: { qualificationTypes: [], olPasses: 6, olMandatorySubjects: ["Mathematics", "English"] } },

    // KDU (8)
    { institution: institutions[8]._id, name: "BSc in Defence and Strategic Studies", awardLevel: "Bachelor", description: "Defence university degree with IT components.", duration: "3 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2, acceptedFields: ["Any"], otherRequirements: "3 passes in A/L + defence clearance" } },
    { institution: institutions[8]._id, name: "BSc in Management and Information Technology", awardLevel: "Bachelor", description: "Management and IT combined degree programme.", duration: "4 years", entryType: "Normal Entry", entryRequirements: { qualificationTypes: [], gpa: 2, acceptedFields: ["Business / Management", "IT / Computing", "Any"], otherRequirements: "3 passes in A/L (any stream)" } },
    { institution: institutions[8]._id, name: "Diploma in Logistics Management", awardLevel: "Diploma", description: "Logistics diploma for A/L qualified students.", duration: "1 year", entryRequirements: { qualificationTypes: [], alStream: "Any", alPasses: 2 } },
    { institution: institutions[8]._id, name: "Certificate in IT Fundamentals", awardLevel: "Certificate", description: "IT certificate for O/L qualified students.", duration: "6 months", entryRequirements: { qualificationTypes: [], olPasses: 5 } },

    // Royal Institute Colombo (9)
    { institution: institutions[9]._id, name: "Diploma in Accounting and Finance", awardLevel: "Diploma", description: "Accounting diploma for O/L qualified students.", duration: "1 year", entryRequirements: { qualificationTypes: [], olPasses: 6, olMandatorySubjects: ["Mathematics", "Commerce"] } },
    { institution: institutions[9]._id, name: "HND in Business", awardLevel: "HND", description: "Business HND for A/L qualified students.", duration: "2 years", entryRequirements: { qualificationTypes: [], alStream: "Commerce", alPasses: 2 } },
    { institution: institutions[9]._id, name: "BSc in Business Management", awardLevel: "Bachelor", description: "Business management degree programme.", duration: "3 years", entryType: "Direct Entry", entryRequirements: { qualificationTypes: ["HND", "Diploma", "A/L"], qualificationNames: ["Pearson HND", "SLIATE HND"], gpa: 2, acceptedFields: ["Business / Management", "Any"], requiredField: "Business / Management", otherRequirements: "A/L 3 passes or HND completion" } },
    { institution: institutions[9]._id, name: "Foundation in Business", awardLevel: "Foundation", description: "Foundation programme for business degree entry.", duration: "1 year", entryRequirements: { qualificationTypes: [], olPasses: 6, olMandatorySubjects: ["Mathematics", "English"] } },

    // ===== Demo courses for Discover Your Pathway testing =====

    // BCAS Campus (0)
    {
      institution: institutions[0]._id,
      name: "Certificate in Accounting and Business",
      awardLevel: "Certificate",
      description: "Short certificate covering bookkeeping, business communication and basic financial statements.",
      duration: "6 months",
      entryType: "Normal Entry",
      awardingBody: "BCAS Campus",
      slqfLevel: 1,
      nvqLevel: 3,
      credits: 30,
      mediumOfInstruction: ["English", "Sinhala"],
      studyMode: "Part-time",
      fees: "LKR 55,000",
      entryRequirements: {
        qualificationTypes: [],
        olPasses: 5,
        olMandatorySubjects: ["Mathematics"],
        acceptedFields: ["Business / Management", "Any"],
      },
    },

    // ESOFT Metro Campus (1)
    {
      institution: institutions[1]._id,
      name: "Certificate in English for Careers",
      awardLevel: "Certificate",
      description: "Open-entry certificate focused on workplace English, interview skills and business writing.",
      duration: "3 months",
      entryType: "Normal Entry",
      awardingBody: "ESOFT Metro Campus",
      slqfLevel: 1,
      nvqLevel: 2,
      credits: 15,
      mediumOfInstruction: ["English", "Sinhala"],
      studyMode: "Online",
      fees: "LKR 35,000",
      entryRequirements: { openEntry: true, acceptedFields: ["Any"] },
    },

    // ICBT Campus (2)
    {
      institution: institutions[2]._id,
      name: "HND in Quantity Surveying",
      awardLevel: "HND",
      description: "Higher National Diploma covering construction measurement, cost planning and contract administration.",
      duration: "2 years",
      entryType: "Normal Entry",
      awardingBody: "ICBT Campus",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      mediumOfInstruction: ["English"],
      studyMode: "Full-time",
      fees: "LKR 240,000 per year",
      entryRequirements: {
        qualificationTypes: [],
        alStream: "Any",
        alPasses: 2,
        acceptedFields: ["Any"],
        otherRequirements: "Pass in Mathematics at O/L",
      },
    },

    // SLIIT (3)
    {
      institution: institutions[3]._id,
      name: "BSc (Hons) Engineering",
      awardLevel: "Bachelor",
      description: "Engineering honours degree with a common first year and civil, mechanical or electrical specialisations.",
      duration: "4 years",
      entryType: "Normal Entry",
      awardingBody: "SLIIT",
      slqfLevel: 6,
      credits: 120,
      mediumOfInstruction: ["English"],
      studyMode: "Full-time",
      fees: "LKR 480,000 per year",
      entryRequirements: {
        qualificationTypes: [],
        alStream: "Physical Science",
        alPasses: 2,
        alMandatorySubjects: ["Combined Mathematics"],
        alSubjectCombinations: [
          ["Combined Mathematics", "Physics"],
          ["Combined Mathematics", "Chemistry"],
        ],
        acceptedFields: ["Any"],
        otherRequirements: "A/L Physical Science stream with Combined Mathematics and Physics or Chemistry",
      },
    },
    {
      institution: institutions[3]._id,
      name: "Postgraduate Diploma in Data Science",
      awardLevel: "Postgraduate Diploma",
      description: "One-year postgraduate diploma covering statistics, machine learning and data engineering.",
      duration: "1 year",
      entryType: "Normal Entry",
      awardingBody: "SLIIT",
      slqfLevel: 8,
      credits: 30,
      mediumOfInstruction: ["English"],
      studyMode: "Hybrid",
      fees: "LKR 350,000",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.5,
        minCredits: 90,
        acceptedQualificationLevels: ["SLQF 6"],
        acceptedFields: ["IT / Computing", "Science", "Engineering", "Any"],
        requiredField: "IT / Computing",
        otherRequirements: "Bachelor's degree with at least 90 credits",
      },
    },

    // NSBM Green University (4)
    {
      institution: institutions[4]._id,
      name: "MSc in Business Analytics",
      awardLevel: "Master",
      description: "Master's programme combining predictive analytics, data visualisation and business strategy.",
      duration: "18 months",
      entryType: "Normal Entry",
      awardingBody: "NSBM Green University",
      slqfLevel: 9,
      credits: 45,
      mediumOfInstruction: ["English"],
      studyMode: "Hybrid",
      fees: "LKR 520,000",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.75,
        acceptedAwardingBodies: [
          "University of Colombo",
          "SLIIT",
          "NSBM Green University",
          "University of Peradeniya",
        ],
        acceptedFields: ["IT / Computing", "Business / Management", "Any"],
        requiredField: "IT / Computing",
        otherRequirements: "Bachelor's degree in a related field",
      },
    },

    // University of Colombo (5)
    {
      institution: institutions[5]._id,
      name: "BSc in Nursing",
      awardLevel: "Bachelor",
      description: "Four-year nursing degree preparing graduates for clinical practice and community health leadership.",
      duration: "4 years",
      entryType: "Normal Entry",
      awardingBody: "University of Colombo",
      slqfLevel: 6,
      credits: 120,
      mediumOfInstruction: ["English", "Sinhala"],
      studyMode: "Full-time",
      fees: "Government-funded (no tuition fee)",
      entryRequirements: {
        qualificationTypes: [],
        alStream: "Biological Science",
        alPasses: 3,
        alMandatorySubjects: ["Biology"],
        acceptedFields: ["Any"],
        otherRequirements: "A/L Biological Science stream with passes in Biology, Chemistry and Physics",
      },
    },
    {
      institution: institutions[5]._id,
      name: "Master of Business Administration (MBA)",
      awardLevel: "Master",
      description: "Part-time MBA for working professionals covering leadership, finance, marketing and strategy.",
      duration: "2 years",
      entryType: "Normal Entry",
      awardingBody: "University of Colombo",
      slqfLevel: 9,
      credits: 60,
      mediumOfInstruction: ["English"],
      studyMode: "Part-time",
      fees: "LKR 650,000",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.5,
        acceptedFields: ["Business / Management", "Any"],
        requiredField: "Business / Management",
        otherRequirements: "Bachelor's degree and at least two years of work experience",
      },
    },
    {
      institution: institutions[5]._id,
      name: "PhD in Computer Science",
      awardLevel: "PhD",
      description: "Research doctorate in computer science covering artificial intelligence, cybersecurity and distributed systems.",
      duration: "3-4 years",
      entryType: "Normal Entry",
      awardingBody: "University of Colombo",
      slqfLevel: 11,
      mediumOfInstruction: ["English"],
      studyMode: "Full-time",
      fees: "Funded research studentship available",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 3,
        acceptedFields: ["IT / Computing", "Engineering", "Any"],
        requiredField: "IT / Computing",
        otherRequirements: "Strong academic record and research proposal",
      },
    },

    // APIIT Sri Lanka (7)
    {
      institution: institutions[7]._id,
      name: "Diploma in Information Technology",
      awardLevel: "Diploma",
      description: "Practical IT diploma covering programming, networking, databases and web development.",
      duration: "1 year",
      entryType: "Normal Entry",
      awardingBody: "APIIT Sri Lanka",
      slqfLevel: 3,
      nvqLevel: 4,
      credits: 60,
      mediumOfInstruction: ["English"],
      studyMode: "Full-time",
      fees: "LKR 165,000",
      entryRequirements: {
        qualificationTypes: [],
        olPasses: 6,
        olMandatorySubjects: ["Mathematics", "English"],
        acceptedFields: ["Any"],
      },
    },
    {
      institution: institutions[7]._id,
      name: "MSc in Project Management",
      awardLevel: "Master",
      description: "Master's degree in project management for HND and Bachelor's graduates leading technical teams.",
      duration: "1 year",
      entryType: "Normal Entry",
      awardingBody: "APIIT Sri Lanka",
      slqfLevel: 9,
      credits: 60,
      mediumOfInstruction: ["English"],
      studyMode: "Part-time",
      fees: "LKR 580,000",
      entryRequirements: {
        qualificationTypes: ["HND", "Bachelor"],
        gpa: 2.5,
        acceptedFields: ["Any"],
        otherRequirements: "HND with GPA 2.5 or a Bachelor's degree",
      },
    },

    // Royal Institute Colombo (9)
    {
      institution: institutions[9]._id,
      name: "Diploma in Tourism and Hospitality Management",
      awardLevel: "Diploma",
      description: "Diploma covering tourism operations, hospitality service and event management with industry visits.",
      duration: "1 year",
      entryType: "Normal Entry",
      awardingBody: "Royal Institute Colombo",
      slqfLevel: 3,
      nvqLevel: 4,
      credits: 60,
      mediumOfInstruction: ["English", "Sinhala"],
      studyMode: "Full-time",
      fees: "LKR 130,000",
      entryRequirements: {
        qualificationTypes: [],
        olPasses: 5,
        acceptedFields: ["Any"],
        otherRequirements: "Pass in English at O/L",
      },
    },

    // ---- Additional 48 Realistic Sri Lankan Courses (Total: 100) ----

    // University of Moratuwa (10)
    {
      institution: inst(10),
      name: "BSc Engineering (Hons) in Civil Engineering",
      awardLevel: "Bachelor",
      fieldOfStudy: "Engineering",
      description: "Four-year honours degree in structural, geotechnical, transportation, and water resources engineering.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 150,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Physical Science",
        alPasses: 3,
        alMandatorySubjects: ["Combined Mathematics", "Physics", "Chemistry"],
        acceptedFields: ["Engineering", "Science"],
      },
    },
    {
      institution: inst(10),
      name: "BSc Engineering (Hons) in Electrical Engineering",
      awardLevel: "Bachelor",
      fieldOfStudy: "Engineering",
      description: "Honours degree covering power systems, high-voltage engineering, control systems, and renewable energy.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 150,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Physical Science",
        alPasses: 3,
        alMandatorySubjects: ["Combined Mathematics", "Physics", "Chemistry"],
        acceptedFields: ["Engineering", "Science"],
      },
    },
    {
      institution: inst(10),
      name: "BSc (Hons) in Transport and Logistics Management",
      awardLevel: "Bachelor",
      fieldOfStudy: "Business / Management",
      description: "Specialized degree in supply chain management, maritime logistics, aviation, and transport planning.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["Business / Management", "Engineering", "Any"],
      },
    },
    {
      institution: inst(10),
      name: "Bachelor of Design (Fashion Design & Product Development)",
      awardLevel: "Bachelor",
      fieldOfStudy: "Arts / Humanities",
      description: "Creative degree focused on apparel design, textile technology, and Sri Lankan garment industry innovation.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["Arts / Humanities", "Any"],
      },
    },
    {
      institution: inst(10),
      name: "Master of Business Administration in Management of Technology",
      awardLevel: "Master",
      fieldOfStudy: "Business / Management",
      description: "Postgraduate MBA tailored for engineers and IT leaders managing technology-driven enterprises.",
      duration: "2 years",
      entryType: "Normal Entry",
      slqfLevel: 9,
      credits: 60,
      studyMode: "Part-time",
      fees: "LKR 680,000",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.5,
        acceptedFields: ["Engineering", "IT / Computing", "Business / Management", "Science"],
      },
    },
    {
      institution: inst(10),
      name: "MSc in Structural Engineering",
      awardLevel: "Master",
      fieldOfStudy: "Engineering",
      description: "Advanced postgraduate study in earthquake-resistant design, bridge engineering, and finite element analysis.",
      duration: "2 years",
      entryType: "Normal Entry",
      slqfLevel: 9,
      credits: 60,
      studyMode: "Part-time",
      fees: "LKR 480,000",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.75,
        acceptedFields: ["Engineering"],
        requiredField: "Engineering",
      },
    },
    {
      institution: inst(10),
      name: "Postgraduate Diploma in Construction Project Management",
      awardLevel: "Postgraduate Diploma",
      fieldOfStudy: "Engineering",
      description: "Industry-oriented postgraduate diploma covering FIDIC contracts, quantity surveying, and site management.",
      duration: "1 year",
      entryType: "Normal Entry",
      slqfLevel: 8,
      credits: 30,
      studyMode: "Part-time",
      fees: "LKR 320,000",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.2,
        acceptedFields: ["Engineering", "Business / Management", "Any"],
      },
    },
    {
      institution: inst(10),
      name: "PhD in Civil and Environmental Engineering",
      awardLevel: "PhD",
      fieldOfStudy: "Engineering",
      description: "Doctoral research programme in sustainable infrastructure, coastal engineering, and smart materials.",
      duration: "3-4 years",
      entryType: "Normal Entry",
      slqfLevel: 11,
      studyMode: "Full-time",
      fees: "Funded research studentship available",
      entryRequirements: {
        qualificationTypes: ["Master", "Bachelor"],
        gpa: 3.2,
        acceptedFields: ["Engineering"],
        requiredField: "Engineering",
      },
    },

    // University of Peradeniya (11)
    {
      institution: inst(11),
      name: "BSc (Hons) in Agricultural Technology & Management",
      awardLevel: "Bachelor",
      fieldOfStudy: "Science",
      description: "Comprehensive degree in modern agriculture, agribusiness, biotechnology, and sustainable food systems.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Biological Science",
        alPasses: 3,
        alMandatorySubjects: ["Biology", "Chemistry"],
        acceptedFields: ["Science", "Any"],
      },
    },
    {
      institution: inst(11),
      name: "Bachelor of Veterinary Science (BVSc)",
      awardLevel: "Bachelor",
      fieldOfStudy: "Medicine / Health Sciences",
      description: "Professional veterinary medicine degree covering animal health, surgery, and livestock production.",
      duration: "5 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 150,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Biological Science",
        alPasses: 3,
        alMandatorySubjects: ["Biology", "Chemistry", "Physics"],
        acceptedFields: ["Medicine / Health Sciences", "Science"],
      },
    },
    {
      institution: inst(11),
      name: "Bachelor of Laws (LLB) Honours",
      awardLevel: "Bachelor",
      fieldOfStudy: "Law",
      description: "Undergraduate law degree covering constitutional, criminal, commercial, and international law.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Arts",
        alPasses: 3,
        acceptedFields: ["Law", "Arts / Humanities", "Any"],
      },
    },
    {
      institution: inst(11),
      name: "BA (Hons) in Economics",
      awardLevel: "Bachelor",
      fieldOfStudy: "Arts / Humanities",
      description: "Honours degree in microeconomics, macroeconomics, econometrics, and Sri Lankan development policy.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Arts",
        alPasses: 3,
        acceptedFields: ["Arts / Humanities", "Business / Management", "Any"],
      },
    },
    {
      institution: inst(11),
      name: "MSc in Environmental Science",
      awardLevel: "Master",
      fieldOfStudy: "Science",
      description: "Postgraduate programme in biodiversity conservation, climate change, and environmental impact assessment.",
      duration: "2 years",
      entryType: "Normal Entry",
      slqfLevel: 9,
      credits: 60,
      studyMode: "Part-time",
      fees: "LKR 340,000",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.5,
        acceptedFields: ["Science", "Engineering", "Any"],
      },
    },
    {
      institution: inst(11),
      name: "Master of Laws (LLM)",
      awardLevel: "Master",
      fieldOfStudy: "Law",
      description: "Postgraduate legal studies in corporate law, human rights, and international trade law.",
      duration: "2 years",
      entryType: "Normal Entry",
      slqfLevel: 9,
      credits: 60,
      studyMode: "Part-time",
      fees: "LKR 410,000",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.5,
        acceptedFields: ["Law"],
        requiredField: "Law",
      },
    },

    // NIBM - National Institute of Business Management (12)
    {
      institution: inst(12),
      name: "Certificate in Computer Applications",
      awardLevel: "Certificate",
      fieldOfStudy: "IT / Computing",
      description: "Hands-on foundational certificate in office productivity, web basics, and Python programming.",
      duration: "4 months",
      entryType: "Normal Entry",
      slqfLevel: 1,
      nvqLevel: 3,
      credits: 30,
      studyMode: "Part-time",
      fees: "LKR 45,000",
      entryRequirements: {
        qualificationTypes: ["O/L"],
        olPasses: 5,
        acceptedFields: ["Any"],
      },
    },
    {
      institution: inst(12),
      name: "Diploma in Software Engineering (NIBM)",
      awardLevel: "Diploma",
      fieldOfStudy: "IT / Computing",
      description: "Practical software engineering diploma covering Java, C#, SQL databases, and web application development.",
      duration: "1 year",
      entryType: "Normal Entry",
      slqfLevel: 3,
      nvqLevel: 4,
      credits: 60,
      studyMode: "Full-time",
      fees: "LKR 185,000",
      entryRequirements: {
        qualificationTypes: ["O/L"],
        olPasses: 6,
        olMandatorySubjects: ["Mathematics", "English"],
        acceptedFields: ["IT / Computing", "Any"],
      },
    },
    {
      institution: inst(12),
      name: "Diploma in Human Resource Management",
      awardLevel: "Diploma",
      fieldOfStudy: "Business / Management",
      description: "Professional HRM diploma covering talent acquisition, Sri Lankan labour law, and performance management.",
      duration: "1 year",
      entryType: "Normal Entry",
      slqfLevel: 3,
      nvqLevel: 4,
      credits: 60,
      studyMode: "Part-time",
      fees: "LKR 145,000",
      entryRequirements: {
        qualificationTypes: ["O/L"],
        olPasses: 6,
        olMandatorySubjects: ["English"],
        acceptedFields: ["Business / Management", "Any"],
      },
    },
    {
      institution: inst(12),
      name: "Higher National Diploma in Software Engineering (NIBM)",
      awardLevel: "HND",
      fieldOfStudy: "IT / Computing",
      description: "Industry-recognized HND focusing on enterprise software architecture, mobile apps, and cloud computing.",
      duration: "2 years",
      entryType: "Normal Entry",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 290,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L", "Diploma"],
        alStream: "Any",
        alPasses: 2,
        acceptedFields: ["IT / Computing", "Any"],
      },
    },
    {
      institution: inst(12),
      name: "BSc (Hons) Data Science",
      awardLevel: "Bachelor",
      fieldOfStudy: "IT / Computing",
      description: "Undergraduate degree in machine learning, big data analytics, statistics, and data visualization.",
      duration: "3 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 450,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["IT / Computing", "Science", "Any"],
      },
    },
    {
      institution: inst(12),
      name: "Postgraduate Diploma in Business Analytics",
      awardLevel: "Postgraduate Diploma",
      fieldOfStudy: "Business / Management",
      description: "Executive postgraduate diploma in Power BI, predictive modelling, and data-driven business decisions.",
      duration: "1 year",
      entryType: "Normal Entry",
      slqfLevel: 8,
      credits: 30,
      studyMode: "Hybrid",
      fees: "LKR 360,000",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.3,
        acceptedFields: ["Business / Management", "IT / Computing", "Any"],
      },
    },

    // SLIATE (13)
    {
      institution: inst(13),
      name: "HND in Information Technology (SLIATE)",
      awardLevel: "HND",
      fieldOfStudy: "IT / Computing",
      description: "National Higher National Diploma in IT offered at ATI centres across Sri Lanka.",
      duration: "2.5 years",
      entryType: "Normal Entry",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      studyMode: "Full-time",
      fees: "State Institute (Free / Nominal Fee)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["IT / Computing", "Any"],
      },
    },
    {
      institution: inst(13),
      name: "HND in Accountancy (HNDA)",
      awardLevel: "HND",
      fieldOfStudy: "Business / Management",
      description: "Established 4-year accountancy qualification recognized for finance, audit, and banking careers.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      studyMode: "Full-time",
      fees: "State Institute (Free / Nominal Fee)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Commerce",
        alPasses: 3,
        acceptedFields: ["Business / Management", "Any"],
      },
    },
    {
      institution: inst(13),
      name: "HND in Engineering (Civil)",
      awardLevel: "HND",
      fieldOfStudy: "Engineering",
      description: "Practical civil engineering diploma covering surveying, structural drafting, and highway construction.",
      duration: "3.5 years",
      entryType: "Normal Entry",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      studyMode: "Full-time",
      fees: "State Institute (Free / Nominal Fee)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Physical Science",
        alPasses: 3,
        alMandatorySubjects: ["Combined Mathematics", "Physics"],
        acceptedFields: ["Engineering", "Any"],
      },
    },
    {
      institution: inst(13),
      name: "HND in Engineering (Mechanical)",
      awardLevel: "HND",
      fieldOfStudy: "Engineering",
      description: "Technical diploma in thermodynamics, manufacturing technology, CAD/CAM, and automotive systems.",
      duration: "3.5 years",
      entryType: "Normal Entry",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      studyMode: "Full-time",
      fees: "State Institute (Free / Nominal Fee)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Technology",
        alPasses: 3,
        acceptedFields: ["Engineering", "Any"],
      },
    },
    {
      institution: inst(13),
      name: "HND in Tourism and Hospitality Management (SLIATE)",
      awardLevel: "HND",
      fieldOfStudy: "Hospitality / Tourism",
      description: "National diploma preparing graduates for hotel operations, eco-tourism, and travel agency management.",
      duration: "3 years",
      entryType: "Normal Entry",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      studyMode: "Full-time",
      fees: "State Institute (Free / Nominal Fee)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["Hospitality / Tourism", "Business / Management", "Any"],
      },
    },
    {
      institution: inst(13),
      name: "HND in English (SLIATE)",
      awardLevel: "HND",
      fieldOfStudy: "Arts / Humanities",
      description: "Advanced diploma in English literature, linguistics, business communication, and ELT methodology.",
      duration: "2.5 years",
      entryType: "Normal Entry",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      studyMode: "Full-time",
      fees: "State Institute (Free / Nominal Fee)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["Arts / Humanities", "Any"],
      },
    },

    // CINEC Campus (14)
    {
      institution: inst(14),
      name: "Certificate in Maritime Studies & Seamanship",
      awardLevel: "Certificate",
      fieldOfStudy: "Engineering",
      description: "Entry-level maritime training programme covering navigation safety, seamanship, and STCW basics.",
      duration: "6 months",
      entryType: "Normal Entry",
      slqfLevel: 1,
      nvqLevel: 3,
      credits: 30,
      studyMode: "Full-time",
      fees: "LKR 120,000",
      entryRequirements: {
        qualificationTypes: ["O/L"],
        olPasses: 6,
        olMandatorySubjects: ["Mathematics", "English"],
        acceptedFields: ["Engineering", "Any"],
      },
    },
    {
      institution: inst(14),
      name: "BSc (Hons) in Marine Engineering",
      awardLevel: "Bachelor",
      fieldOfStudy: "Engineering",
      description: "Degree in ship propulsion, marine machinery, naval architecture, and maritime safety management.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 480,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Physical Science",
        alPasses: 3,
        alMandatorySubjects: ["Combined Mathematics", "Physics"],
        acceptedFields: ["Engineering"],
      },
    },
    {
      institution: inst(14),
      name: "BSc (Hons) in Logistics and Transportation",
      awardLevel: "Bachelor",
      fieldOfStudy: "Business / Management",
      description: "Industry-focused degree in port operations, freight forwarding, and global supply chain strategy.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 390,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["Business / Management", "Any"],
      },
    },
    {
      institution: inst(14),
      name: "BSc (Hons) in Aircraft Maintenance Engineering",
      awardLevel: "Bachelor",
      fieldOfStudy: "Engineering",
      description: "Specialized aviation engineering degree covering airframes, avionics, and turbine propulsion systems.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 520,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Physical Science",
        alPasses: 3,
        alMandatorySubjects: ["Combined Mathematics", "Physics"],
        acceptedFields: ["Engineering"],
      },
    },
    {
      institution: inst(14),
      name: "Diploma in Culinary Arts & Hotel Operations",
      awardLevel: "Diploma",
      fieldOfStudy: "Hospitality / Tourism",
      description: "Hands-on culinary and hospitality diploma with commercial kitchen training and hotel internship.",
      duration: "1 year",
      entryType: "Normal Entry",
      slqfLevel: 3,
      nvqLevel: 4,
      credits: 60,
      studyMode: "Full-time",
      fees: "LKR 210,000",
      entryRequirements: {
        qualificationTypes: ["O/L"],
        olPasses: 5,
        acceptedFields: ["Hospitality / Tourism", "Any"],
      },
    },

    // University of Kelaniya (15)
    {
      institution: inst(15),
      name: "BSc (Hons) in Software Engineering",
      awardLevel: "Bachelor",
      fieldOfStudy: "IT / Computing",
      description: "State university honours degree focusing on software architecture, DevOps, and enterprise systems.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Physical Science",
        alPasses: 3,
        alMandatorySubjects: ["Combined Mathematics", "Physics"],
        acceptedFields: ["IT / Computing", "Engineering"],
      },
    },
    {
      institution: inst(15),
      name: "BBM (Hons) in Accountancy",
      awardLevel: "Bachelor",
      fieldOfStudy: "Business / Management",
      description: "Honours degree in financial accounting, auditing, taxation, and corporate finance.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Commerce",
        alPasses: 3,
        alMandatorySubjects: ["Accounting", "Business Studies", "Economics"],
        acceptedFields: ["Business / Management"],
      },
    },
    {
      institution: inst(15),
      name: "BBM (Hons) in Marketing",
      awardLevel: "Bachelor",
      fieldOfStudy: "Business / Management",
      description: "Undergraduate degree in brand strategy, consumer behaviour, digital marketing, and retail analytics.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Commerce",
        alPasses: 3,
        acceptedFields: ["Business / Management", "Any"],
      },
    },
    {
      institution: inst(15),
      name: "BA (Hons) in Mass Communication",
      awardLevel: "Bachelor",
      fieldOfStudy: "Arts / Humanities",
      description: "Degree in journalism, digital media production, public relations, and broadcast communication.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "State University (UGC)",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Arts",
        alPasses: 3,
        acceptedFields: ["Arts / Humanities", "Any"],
      },
    },
    {
      institution: inst(15),
      name: "Master of Arts in Linguistics",
      awardLevel: "Master",
      fieldOfStudy: "Arts / Humanities",
      description: "Postgraduate programme in applied linguistics, sociolinguistics, and computational language studies.",
      duration: "2 years",
      entryType: "Normal Entry",
      slqfLevel: 9,
      credits: 60,
      studyMode: "Part-time",
      fees: "LKR 220,000",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.5,
        acceptedFields: ["Arts / Humanities", "Any"],
      },
    },

    // Additional courses across SLIIT, NSBM, BCAS, ESOFT, ICBT, IIT, APIIT, KDU, UoC (0..9)
    {
      institution: inst(3),
      name: "BSc (Hons) in Cyber Security",
      awardLevel: "Bachelor",
      fieldOfStudy: "IT / Computing",
      description: "Degree in ethical hacking, network defense, digital forensics, and security operations.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 440,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["IT / Computing", "Any"],
      },
    },
    {
      institution: inst(3),
      name: "BBA (Hons) in Business Analytics",
      awardLevel: "Bachelor",
      fieldOfStudy: "Business / Management",
      description: "Business degree blending management fundamentals with statistical modelling and BI dashboards.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 380,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["Business / Management", "Any"],
      },
    },
    {
      institution: inst(4),
      name: "BSc (Hons) in Multimedia",
      awardLevel: "Bachelor",
      fieldOfStudy: "Arts / Humanities",
      description: "Creative technology degree covering 3D animation, UI/UX design, motion graphics, and game design.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 390,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["Arts / Humanities", "IT / Computing", "Any"],
      },
    },
    {
      institution: inst(4),
      name: "BSc (Hons) in Accounting and Finance",
      awardLevel: "Bachelor",
      fieldOfStudy: "Business / Management",
      description: "Degree aligned with CIMA and ACCA exemptions covering corporate finance and auditing.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 370,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Commerce",
        alPasses: 3,
        acceptedFields: ["Business / Management", "Any"],
      },
    },
    {
      institution: inst(6),
      name: "BEng (Hons) Software Engineering",
      awardLevel: "Bachelor",
      fieldOfStudy: "IT / Computing",
      description: "UK-affiliated software engineering degree with a mandatory 1-year industry placement in Sri Lanka.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 520,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["IT / Computing", "Engineering", "Any"],
      },
    },
    {
      institution: inst(6),
      name: "MSc in Artificial Intelligence",
      awardLevel: "Master",
      fieldOfStudy: "IT / Computing",
      description: "Advanced postgraduate degree in deep learning, NLP, computer vision, and generative AI systems.",
      duration: "1.5 years",
      entryType: "Normal Entry",
      slqfLevel: 9,
      credits: 60,
      studyMode: "Part-time",
      fees: "LKR 690,000",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.5,
        acceptedFields: ["IT / Computing", "Engineering", "Science"],
      },
    },
    {
      institution: inst(7),
      name: "LLB (Hons) Law (APIIT)",
      awardLevel: "Bachelor",
      fieldOfStudy: "Law",
      description: "UK qualifying law degree preparing students for Sri Lanka Law College and corporate legal practice.",
      duration: "3 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 540,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 3,
        acceptedFields: ["Law", "Arts / Humanities", "Any"],
      },
    },
    {
      institution: inst(0),
      name: "HND in Biomedical Science",
      awardLevel: "HND",
      fieldOfStudy: "Medicine / Health Sciences",
      description: "Pearson BTEC HND in Applied Sciences (Biomedical) leading to laboratory and degree pathways.",
      duration: "2 years",
      entryType: "Normal Entry",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 260,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Biological Science",
        alPasses: 2,
        alMandatorySubjects: ["Biology", "Chemistry"],
        acceptedFields: ["Medicine / Health Sciences", "Science"],
      },
    },
    {
      institution: inst(0),
      name: "HND in Quantity Surveying",
      awardLevel: "HND",
      fieldOfStudy: "Engineering",
      description: "Pearson HND in Construction & the Built Environment (Quantity Surveying) for construction careers.",
      duration: "2 years",
      entryType: "Normal Entry",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 270,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 2,
        acceptedFields: ["Engineering", "Any"],
      },
    },
    {
      institution: inst(1),
      name: "BSc (Hons) Software Engineering (Top-Up)",
      awardLevel: "Bachelor",
      fieldOfStudy: "IT / Computing",
      description: "1-year UK top-up degree for HND Computing and Software Engineering graduates.",
      duration: "1 year (top-up)",
      entryType: "Top-Up",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Part-time",
      fees: "LKR 460,000",
      entryRequirements: {
        qualificationTypes: ["HND", "Diploma"],
        qualificationNames: ["Pearson HND", "SLIATE HND", "ESOFT Diploma", "NIBM Diploma"],
        gpa: 2.5,
        acceptedFields: ["IT / Computing", "Any"],
        requiredField: "IT / Computing",
      },
    },
    {
      institution: inst(2),
      name: "BSc (Hons) Quantity Surveying (Top-Up)",
      awardLevel: "Bachelor",
      fieldOfStudy: "Engineering",
      description: "Final-year UK top-up degree for HND Quantity Surveying and Civil Engineering holders.",
      duration: "1 year (top-up)",
      entryType: "Top-Up",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Part-time",
      fees: "LKR 490,000",
      entryRequirements: {
        qualificationTypes: ["HND"],
        qualificationNames: ["Pearson HND", "SLIATE HND"],
        gpa: 2.5,
        acceptedFields: ["Engineering", "Any"],
        requiredField: "Engineering",
      },
    },
    {
      institution: inst(8),
      name: "BSc (Hons) in Physiotherapy",
      awardLevel: "Bachelor",
      fieldOfStudy: "Medicine / Health Sciences",
      description: "Allied health sciences degree with clinical rotations in rehabilitation and sports physiotherapy.",
      duration: "4 years",
      entryType: "Normal Entry",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 380,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Biological Science",
        alPasses: 3,
        alMandatorySubjects: ["Biology", "Chemistry", "Physics"],
        acceptedFields: ["Medicine / Health Sciences", "Science"],
      },
    },

    // Additional HND IT & Top-Up Degrees
    {
      institution: inst(1),
      name: "HND in Cyber Security",
      awardLevel: "HND",
      fieldOfStudy: "IT / Computing",
      description: "Pearson BTEC HND in Computing (Cyber Security) covering ethical hacking, network defense, and digital forensics.",
      duration: "2 years",
      entryType: "Normal Entry",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 265,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 2,
        acceptedFields: ["IT / Computing", "Any"],
      },
    },
    {
      institution: inst(2),
      name: "HND in Network Engineering & Cloud Computing",
      awardLevel: "HND",
      fieldOfStudy: "IT / Computing",
      description: "Pearson HND in Computing (Network Engineering) with Cisco routing, Linux administration, and AWS cloud.",
      duration: "2 years",
      entryType: "Normal Entry",
      slqfLevel: 4,
      nvqLevel: 5,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 260,000 per year",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 2,
        acceptedFields: ["IT / Computing", "Engineering", "Any"],
      },
    },
    {
      institution: inst(0),
      name: "BSc (Hons) Computer Science (Top-Up)",
      awardLevel: "Bachelor",
      fieldOfStudy: "IT / Computing",
      description: "1-year UK honours top-up degree for HND in Computing and IT diploma holders.",
      duration: "1 year (top-up)",
      entryType: "Top-Up",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Part-time",
      fees: "LKR 450,000",
      entryRequirements: {
        qualificationTypes: ["HND", "Diploma"],
        qualificationNames: ["Pearson HND", "SLIATE HND", "BCAS Diploma", "NIBM Diploma"],
        gpa: 2.5,
        acceptedFields: ["IT / Computing", "Any"],
        requiredField: "IT / Computing",
      },
    },
    {
      institution: inst(1),
      name: "BSc (Hons) Cyber Security & Networking (Top-Up)",
      awardLevel: "Bachelor",
      fieldOfStudy: "IT / Computing",
      description: "Final-year UK top-up degree in network security, penetration testing, and cloud governance for HND IT graduates.",
      duration: "1 year (top-up)",
      entryType: "Top-Up",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Part-time",
      fees: "LKR 475,000",
      entryRequirements: {
        qualificationTypes: ["HND", "Diploma"],
        qualificationNames: ["Pearson HND", "SLIATE HND", "ESOFT Diploma"],
        gpa: 2.5,
        acceptedFields: ["IT / Computing", "Any"],
        requiredField: "IT / Computing",
      },
    },
    {
      institution: inst(4),
      name: "BSc (Hons) Business Information Technology (Top-Up)",
      awardLevel: "Bachelor",
      fieldOfStudy: "IT / Computing",
      description: "1-year top-up degree bridging IT systems, enterprise ERP, and business analytics for HND holders.",
      duration: "1 year (top-up)",
      entryType: "Top-Up",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Full-time",
      fees: "LKR 460,000",
      entryRequirements: {
        qualificationTypes: ["HND", "Diploma"],
        qualificationNames: ["Pearson HND", "SLIATE HND", "NIBM Diploma"],
        gpa: 2.5,
        acceptedFields: ["IT / Computing", "Business / Management", "Any"],
      },
    },
    {
      institution: inst(2),
      name: "BSc (Hons) Data Science & AI (Top-Up)",
      awardLevel: "Bachelor",
      fieldOfStudy: "IT / Computing",
      description: "Final-year UK top-up degree in machine learning, big data engineering, and applied AI for HND Computing graduates.",
      duration: "1 year (top-up)",
      entryType: "Top-Up",
      slqfLevel: 6,
      credits: 120,
      studyMode: "Part-time",
      fees: "LKR 485,000",
      entryRequirements: {
        qualificationTypes: ["HND", "Diploma"],
        qualificationNames: ["Pearson HND", "SLIATE HND", "NIBM Diploma", "ESOFT Diploma"],
        gpa: 2.5,
        acceptedFields: ["IT / Computing", "Science", "Any"],
        requiredField: "IT / Computing",
      },
    },
  ];

  return courses.map((course) => {
    const institutionName = institutionNames.get(String(course.institution));
    return {
      ...careerPathwayCourseDefaults[course.awardLevel],
      ...(institutionName ? { awardingBody: institutionName } : {}),
      ...course,
    };
  });
}

async function seedCareerPathway() {
  console.log("--- Seeding Career Pathway Data ---\n");

  const reset = process.argv.includes("--reset");
  await seedCareerPathwayData({
    Institution,
    Course,
    institutionsData: careerPathwayInstitutions,
    buildCourses: buildCareerPathwayCourses,
    reset,
  });

  console.log("\nCareer Pathway test scenarios:");
  console.log("- O/L with 6 passes + Math + English: certificates, diplomas and open-entry courses");
  console.log("- A/L Physical Science, 2 passes, Combined Mathematics + Physics: BSc (Hons) Engineering eligible");
  console.log("- A/L Biological Science, 3 passes, Biology: BSc in Nursing eligible");
  console.log("- HND with GPA 2.5+: top-up BSc and MSc in Project Management");
  console.log("- Bachelor with GPA 3, SLQF 6, 90+ credits, awarding body University of Colombo: PGDip Data Science, MBA, MSc Business Analytics, PhD\n");
}

// ============ DEMO ACTIVITY DATA ============
const dayOffset = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
};

const interviews = [
  {
    seekerEmail: "seeker1@test.com",
    internshipTitle: "Frontend Developer Intern",
    type: "zoom",
    dateOffset: 7,
    time: "10:00 AM",
    zoomLink: "https://zoom.us/j/1234567890",
    notes: "Technical interview with the frontend team.",
    status: "Scheduled",
  },
  {
    seekerEmail: "seeker1@test.com",
    internshipTitle: "Full Stack Developer Intern",
    type: "walkin",
    dateOffset: -10,
    time: "02:00 PM",
    address: "TechNova Solutions, 100 Galle Road, Colombo 03",
    notes: "Bring a valid ID and portfolio.",
    status: "Completed",
  },
  {
    seekerEmail: "seeker2@test.com",
    internshipTitle: "Digital Marketing Intern",
    type: "walkin",
    dateOffset: 5,
    time: "11:30 AM",
    address: "GreenLeaf Marketing, 25 Peradeniya Road, Kandy",
    notes: "Portfolio review session.",
    status: "Scheduled",
  },
  {
    seekerEmail: "seeker3@test.com",
    internshipTitle: "Backend Developer Intern",
    type: "zoom",
    dateOffset: 3,
    time: "03:00 PM",
    zoomLink: "https://zoom.us/j/0987654321",
    notes: "System design discussion.",
    status: "Scheduled",
  },
  {
    seekerEmail: "seeker4@test.com",
    internshipTitle: "QA Engineering Intern",
    type: "walkin",
    dateOffset: -5,
    time: "09:30 AM",
    address: "TechNova Solutions, 100 Galle Road, Colombo 03",
    notes: "Testing practical assessment.",
    status: "Completed",
  },
];

const notifications = [
  { userEmail: "seeker1@test.com", message: "Welcome to CareerBridge! Complete your profile to improve your match scores.", type: "info", read: true, link: "/seeker/profile" },
  { userEmail: "seeker1@test.com", message: "Your application for Frontend Developer Intern has been shortlisted.", type: "success", read: false, link: "/seeker/applications" },
  { userEmail: "seeker1@test.com", message: "Your interview for Full Stack Developer Intern has been completed.", type: "info", read: true, link: "/seeker/applications" },
  { userEmail: "seeker2@test.com", message: "Your application for Digital Marketing Intern has been shortlisted.", type: "success", read: false, link: "/seeker/applications" },
  { userEmail: "seeker2@test.com", message: "You have been selected for UI/UX Design Intern.", type: "success", read: false, link: "/seeker/applications" },
  { userEmail: "seeker3@test.com", message: "Your application for Backend Developer Intern has been shortlisted.", type: "success", read: false, link: "/seeker/applications" },
  { userEmail: "seeker4@test.com", message: "You have been selected for QA Engineering Intern.", type: "success", read: false, link: "/seeker/applications" },
  { userEmail: "employer1@test.com", message: "New application received for Frontend Developer Intern", type: "info", read: false, link: "/employer/applications" },
  { userEmail: "employer1@test.com", message: "New application received for Backend Developer Intern", type: "info", read: false, link: "/employer/applications" },
  { userEmail: "employer2@test.com", message: "New application received for Digital Marketing Intern", type: "info", read: false, link: "/employer/applications" },
  { userEmail: "admin@skills2career.lk", message: "A new company (CloudMint Labs) is awaiting verification.", type: "warning", read: false, link: "/admin/verify-companies" },
];

const conversations = [
  {
    seekerEmail: "seeker1@test.com",
    employerEmail: "employer1@test.com",
    internshipTitle: "Frontend Developer Intern",
    messages: [
      { from: "employer", text: "Hi Amal, thanks for applying for the Frontend Developer Intern role. Your React portfolio looks great!", hoursAgo: 50 },
      { from: "seeker", text: "Thank you! I'd love to learn more about the team and the tech stack.", hoursAgo: 48 },
      { from: "employer", text: "We've scheduled a Zoom interview for next week. You'll find the details on your applications page.", hoursAgo: 24 },
    ],
  },
  {
    seekerEmail: "seeker2@test.com",
    employerEmail: "employer2@test.com",
    internshipTitle: "Digital Marketing Intern",
    messages: [
      { from: "employer", text: "Hi Kavindi, we were impressed by your design portfolio.", hoursAgo: 30 },
      { from: "seeker", text: "Thank you! Happy to discuss the Digital Marketing Intern role further.", hoursAgo: 26 },
    ],
  },
];

const hoursAgo = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000);

async function ensureUser({ email, password, role }) {
  let user = await User.findOne({ email });
  if (user) {
    const update = {};
    if (user.role !== role) update.role = role;
    if (!user.isVerified) update.isVerified = true;
    if (Object.keys(update).length > 0) {
      user = await User.findByIdAndUpdate(user._id, { $set: update }, { new: true });
    }
    return { user, created: false };
  }
  user = await User.create({ email, password, role, isVerified: true });
  return { user, created: true };
}

// ============ MAIN SEED ============
async function seed() {
  await connectDB();
  console.log("Starting seed...\n");

  // ---- Admin account ----
  const { user: adminUser, created: adminCreated } = await ensureUser({
    email: "admin@skills2career.lk",
    password: "Admin@123",
    role: "admin",
  });
  console.log(adminCreated ? "Admin created: admin@skills2career.lk" : "Admin already exists: admin@skills2career.lk");

  const usersByEmail = { "admin@skills2career.lk": adminUser };
  const internshipsByTitle = {};

  // ---- Employers, companies & internships ----
  for (const emp of employers) {
    const { user, created } = await ensureUser({
      email: emp.email,
      password: emp.password,
      role: "employer",
    });
    usersByEmail[emp.email] = user;
    console.log(created ? `Employer created: ${emp.email}` : `Employer updated: ${emp.email}`);

    const companyData = {
      ...emp.company,
      verified: emp.verified !== false,
      logo: emp.company.logo || `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.company.companyName)}&background=2563eb&color=fff&size=128`,
    };
    await CompanyProfile.findOneAndUpdate(
      { user: user._id },
      { $set: companyData },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    console.log(`   Company: ${emp.company.companyName} (${companyData.verified ? "verified" : "pending verification"})`);

    for (const internData of emp.internships) {
      const deadline = new Date(Date.now() + (internData.status === "Closed" ? -5 : 30) * 24 * 60 * 60 * 1000);
      const internship = await Internship.findOneAndUpdate(
        { title: internData.title, postedBy: user._id },
        {
          $set: {
            ...internData,
            company: emp.company.companyName,
            postedBy: user._id,
            deadline,
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
      internshipsByTitle[internData.title] = internship;
      console.log(`   Internship: ${internData.title} [${internData.status}]`);
    }
    console.log("");
  }

  // Ordered internship list matching the seed definition order (used by applyTo indexes).
  const orderedInternships = [];
  for (const emp of employers) {
    for (const internData of emp.internships) {
      orderedInternships.push(internshipsByTitle[internData.title]);
    }
  }

  // ---- Seekers, profiles & applications ----
  const applicationsByKey = {};
  for (const sk of seekers) {
    const { user, created } = await ensureUser({
      email: sk.email,
      password: sk.password,
      role: "seeker",
    });
    usersByEmail[sk.email] = user;
    console.log(created ? `Seeker created: ${sk.email}` : `Seeker updated: ${sk.email}`);

    await SeekerProfile.findOneAndUpdate(
      { user: user._id },
      { $set: sk.profile },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    console.log(`   Profile: ${sk.profile.fullName}`);

    for (const entry of sk.applyTo) {
      const idx = typeof entry === "number" ? entry : entry.index;
      const status = typeof entry === "number" ? "Pending" : entry.status || "Pending";
      const internship = orderedInternships[idx];
      if (!internship) {
        console.log(`   Internship index ${idx} not found, skipping.`);
        continue;
      }
      const application = await Application.findOneAndUpdate(
        { internship: internship._id, student: user._id },
        { $set: { status } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
      applicationsByKey[`${sk.email}::${internship.title}`] = application;
      console.log(`   Applied to: ${internship.title} [${status}]`);
    }
    console.log("");
  }

  // ---- Interviews ----
  for (const iv of interviews) {
    const seeker = usersByEmail[iv.seekerEmail];
    const internship = internshipsByTitle[iv.internshipTitle];
    if (!seeker || !internship) continue;
    const application = applicationsByKey[`${iv.seekerEmail}::${iv.internshipTitle}`];
    if (!application) continue;

    await Interview.findOneAndUpdate(
      { application: application._id },
      {
        $set: {
          application: application._id,
          employer: internship.postedBy,
          seeker: seeker._id,
          internship: internship._id,
          type: iv.type,
          date: dayOffset(iv.dateOffset),
          time: iv.time,
          address: iv.address,
          zoomLink: iv.zoomLink,
          notes: iv.notes,
          status: iv.status,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    console.log(`Interview: ${iv.seekerEmail} -> ${iv.internshipTitle} [${iv.status}]`);
  }
  console.log("");

  // ---- Notifications (insertMany bypasses the save hook that sends emails) ----
  for (const n of notifications) {
    const user = usersByEmail[n.userEmail];
    if (!user) continue;
    const exists = await Notification.findOne({ user: user._id, message: n.message });
    if (!exists) {
      await Notification.insertMany([{
        user: user._id,
        message: n.message,
        type: n.type,
        read: n.read,
        link: n.link,
      }]);
    }
  }
  console.log(`Notifications synced (${notifications.length}).`);

  // ---- Conversations & messages ----
  for (const c of conversations) {
    const seeker = usersByEmail[c.seekerEmail];
    const employer = usersByEmail[c.employerEmail];
    const internship = internshipsByTitle[c.internshipTitle];
    if (!seeker || !employer || !internship) continue;

    let conversation = await Conversation.findOne({
      participants: { $all: [seeker._id, employer._id] },
      internship: internship._id,
    });

    const lastText = c.messages[c.messages.length - 1].text;
    if (!conversation) {
      conversation = await Conversation.create({
        participants: [seeker._id, employer._id],
        internship: internship._id,
        lastMessage: lastText,
      });
    } else {
      conversation.lastMessage = lastText;
      conversation.updatedAt = new Date();
      await conversation.save();
    }

    const messageCount = await Message.countDocuments({ conversation: conversation._id });
    if (messageCount === 0) {
      await Message.insertMany(
        c.messages.map((m) => {
          const ts = hoursAgo(m.hoursAgo);
          return {
            conversation: conversation._id,
            sender: m.from === "seeker" ? seeker._id : employer._id,
            text: m.text,
            read: true,
            createdAt: ts,
            updatedAt: ts,
          };
        })
      );
    }
    console.log(`Conversation: ${c.seekerEmail} <-> ${c.employerEmail} (${c.internshipTitle})`);
  }
  console.log("");

  // ---- Career Pathway data ----
  await seedCareerPathway();

  console.log("Seed complete!");
  console.log("\n--- Test Credentials ---");
  console.log("Admin:      admin@skills2career.lk / Admin@123");
  console.log("Employers:  employer1@test.com, employer2@test.com, employer3@test.com (verified)");
  console.log("            employer4@test.com (pending company verification)");
  console.log("Seekers:    seeker1@test.com, seeker2@test.com, seeker3@test.com, seeker4@test.com, seeker5@test.com");
  console.log("Password:   Test@123 (all employer/seeker accounts)");

  await mongoose.disconnect();
  process.exit(0);
}

if (require.main === module) {
  seed().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
}

module.exports = { buildCareerPathwayCourses };
