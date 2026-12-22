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
  { name: "BCAS Campus", location: "Kandy, Sri Lanka", type: "college", website: "https://bcas.lk" },
  { name: "ESOFT Metro Campus", location: "Colombo, Sri Lanka", type: "institute", website: "https://esoft.lk" },
  { name: "ICBT Campus", location: "Colombo, Sri Lanka", type: "college", website: "https://icbt.lk" },
  { name: "SLIIT", location: "Malabe, Sri Lanka", type: "university", website: "https://sliit.lk" },
  { name: "NSBM Green University", location: "Homagama, Sri Lanka", type: "university", website: "https://nsbm.ac.lk" },
  { name: "University of Colombo", location: "Colombo, Sri Lanka", type: "university", website: "https://cmb.ac.lk" },
  { name: "IIT - Informatics Institute of Technology", location: "Colombo, Sri Lanka", type: "institute", website: "https://iit.ac.lk" },
  { name: "APIIT Sri Lanka", location: "Colombo, Sri Lanka", type: "institute", website: "https://apiit.lk" },
  { name: "General Sir John Kotelawala Defence University", location: "Ratmalana, Sri Lanka", type: "university", website: "https://kdu.ac.lk" },
  { name: "Royal Institute Colombo", location: "Colombo, Sri Lanka", type: "institute", website: "https://royalinstitute.org" },
];

async function seedCareerPathway() {
  console.log("--- Seeding Career Pathway Data ---\n");

  await Institution.deleteMany({});
  await Course.deleteMany({});
  console.log("Cleared existing Career Pathway data.");

  const institutions = await Institution.insertMany(careerPathwayInstitutions);
  console.log(`Inserted ${institutions.length} institutions.`);

  const courses = [
    // BCAS Campus (0)
    { institution: institutions[0]._id, name: "HND in Computing", educationLevel: "A/L", description: "Higher National Diploma in Computing with software development focus.", duration: "2 years", requirements: { alStream: "Any", alPasses: 2, otherRequirements: "Pass in Mathematics at O/L" } },
    { institution: institutions[0]._id, name: "Diploma in Business Management", educationLevel: "O/L", description: "Foundation diploma in business and management principles.", duration: "1 year", requirements: { olPasses: 6, olMandatorySubjects: ["Mathematics", "English"], otherRequirements: "" } },
    { institution: institutions[0]._id, name: "BSc (Hons) Business Management", educationLevel: "Bachelor", entryType: "Top-Up", acceptedFields: ["Business / Management", "Any"], acceptedQualificationTypes: ["HND", "Diploma"], acceptedQualificationNames: ["Pearson HND", "SLIATE HND", "NIBM Diploma", "BCAS Diploma"], description: "UK degree in business management with 1 year top-up after HND.", duration: "1 year (top-up)", requirements: { gpa: 2.5, requiredField: "Business / Management", otherRequirements: "Completion of HND or equivalent" } },
    { institution: institutions[0]._id, name: "Foundation in IT", educationLevel: "O/L", description: "Pre-HND foundation course for O/L qualified students.", duration: "6 months", requirements: { olPasses: 5, olMandatorySubjects: ["Mathematics"], otherRequirements: "" } },

    // ESOFT Metro Campus (1)
    { institution: institutions[1]._id, name: "Level 3 Diploma in Information Technology", educationLevel: "O/L", description: "Entry-level IT diploma for O/L students. Leads to HND.", duration: "1 year", requirements: { olPasses: 6, olMandatorySubjects: ["Mathematics", "English"], otherRequirements: "" } },
    { institution: institutions[1]._id, name: "HND in Software Engineering", educationLevel: "A/L", description: "Software engineering diploma with practical project work.", duration: "2 years", requirements: { alStream: "Any", alPasses: 2, otherRequirements: "O/L Math pass required" } },
    { institution: institutions[1]._id, name: "Diploma in English", educationLevel: "O/L", description: "Professional English diploma for career advancement.", duration: "6 months", requirements: { olPasses: 6, otherRequirements: "" } },
    { institution: institutions[1]._id, name: "BSc (Hons) Computer Science", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["IT / Computing", "Engineering", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "UK honours degree in computer science.", duration: "3 years", requirements: { gpa: 3.0, requiredField: "IT / Computing", otherRequirements: "A/L with 3 passes or foundation completion" } },

    // ICBT Campus (2)
    { institution: institutions[2]._id, name: "HND in Business Management", educationLevel: "A/L", description: "Pearson HND in business with marketing and HR modules.", duration: "2 years", requirements: { alStream: "Any", alPasses: 2, otherRequirements: "" } },
    { institution: institutions[2]._id, name: "Diploma in Network Engineering", educationLevel: "O/L", description: "Cisco and CompTIA aligned networking diploma.", duration: "1 year", requirements: { olPasses: 6, olMandatorySubjects: ["Mathematics", "Science"], otherRequirements: "" } },
    { institution: institutions[2]._id, name: "BSc (Hons) Information Technology", educationLevel: "Bachelor", entryType: "Top-Up", acceptedFields: ["IT / Computing", "Software Engineering", "Any"], acceptedQualificationTypes: ["HND", "Diploma"], acceptedQualificationNames: ["Pearson HND", "SLIATE HND", "NIBM Diploma", "ESOFT Diploma"], description: "UK degree top-up programme after HND completion.", duration: "1 year", requirements: { gpa: 2.5, requiredField: "IT / Computing", otherRequirements: "HND in IT or Computing" } },
    { institution: institutions[2]._id, name: "Foundation Certificate", educationLevel: "O/L", description: "Pre-university foundation for O/L qualified students.", duration: "8 months", requirements: { olPasses: 5, otherRequirements: "" } },

    // SLIIT (3)
    { institution: institutions[3]._id, name: "BSc (Hons) in Information Technology", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["IT / Computing", "Software Engineering", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "UGC-approved degree in IT with software engineering specialization.", duration: "4 years", requirements: { gpa: 2.0, requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream) or foundation" } },
    { institution: institutions[3]._id, name: "BSc (Hons) in Computer Systems & Network Engineering", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["Engineering", "IT / Computing", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "Networking and systems engineering degree programme.", duration: "4 years", requirements: { gpa: 2.0, requiredField: "Engineering", otherRequirements: "3 passes in A/L (any stream) or foundation" } },
    { institution: institutions[3]._id, name: "Foundation in Information Technology", educationLevel: "O/L", description: "SLIIT foundation for O/L qualified students to enter degree.", duration: "1 year", requirements: { olPasses: 6, olMandatorySubjects: ["Mathematics", "English", "Science"], otherRequirements: "" } },
    { institution: institutions[3]._id, name: "MSc in Information Technology", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["IT / Computing", "Software Engineering", "Any"], acceptedQualificationTypes: ["Bachelor"], acceptedQualificationNames: [], description: "Postgraduate degree for IT professionals.", duration: "2 years", requirements: { gpa: 3.0, requiredField: "IT / Computing", otherRequirements: "Bachelor's degree in IT/Computing related field" } },

    // NSBM Green University (4)
    { institution: institutions[4]._id, name: "BSc (Hons) Computer Science", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["IT / Computing", "Software Engineering", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "Computer science degree with AI and data science electives.", duration: "4 years", requirements: { gpa: 2.0, requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream)" } },
    { institution: institutions[4]._id, name: "BSc (Hons) Software Engineering", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["IT / Computing", "Software Engineering", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "Software engineering degree with industry placement.", duration: "4 years", requirements: { gpa: 2.0, requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream)" } },
    { institution: institutions[4]._id, name: "Diploma in Management and IT", educationLevel: "O/L", description: "Dual-focus diploma for O/L qualified students.", duration: "1 year", requirements: { olPasses: 6, olMandatorySubjects: ["Mathematics", "English"], otherRequirements: "" } },
    { institution: institutions[4]._id, name: "Foundation in Science and Technology", educationLevel: "O/L", description: "Foundation programme for technology degree pathways.", duration: "1 year", requirements: { olPasses: 5, olMandatorySubjects: ["Mathematics", "Science"], otherRequirements: "" } },

    // University of Colombo (5)
    { institution: institutions[5]._id, name: "BSc in Information Systems", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["IT / Computing", "Science", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "Public university degree in information systems.", duration: "3 years", requirements: { gpa: 2.5, requiredField: "IT / Computing", otherRequirements: "Good A/L results + UGC selection" } },
    { institution: institutions[5]._id, name: "BSc in Physical Science", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["Science", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "Physical science degree with IT specialization.", duration: "3 years", requirements: { gpa: 2.5, requiredField: "Science", otherRequirements: "A/L Science stream with good results" } },
    { institution: institutions[5]._id, name: "Diploma in Library and Information Science", educationLevel: "A/L", description: "Diploma for A/L qualified students in library science.", duration: "1 year", requirements: { alStream: "Any", alPasses: 3, otherRequirements: "" } },
    { institution: institutions[5]._id, name: "Certificate in Computer Science", educationLevel: "O/L", description: "Certificate programme for O/L qualified students.", duration: "6 months", requirements: { olPasses: 6, olMandatorySubjects: ["Mathematics"], otherRequirements: "" } },

    // IIT (6)
    { institution: institutions[6]._id, name: "BEng (Hons) Software Engineering", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["Engineering", "IT / Computing", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "British Computer Society accredited software engineering degree.", duration: "4 years", requirements: { gpa: 2.5, requiredField: "Engineering", otherRequirements: "3 passes in A/L (any stream) + IIT aptitude test" } },
    { institution: institutions[6]._id, name: "BSc (Hons) Computer Science", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["IT / Computing", "Software Engineering", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "Computer science degree with cybersecurity specialization.", duration: "4 years", requirements: { gpa: 2.5, requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream)" } },
    { institution: institutions[6]._id, name: "Foundation Certificate in Higher Education", educationLevel: "O/L", description: "Foundation for O/L students to enter IIT degree programmes.", duration: "1 year", requirements: { olPasses: 6, olMandatorySubjects: ["Mathematics", "English"], otherRequirements: "" } },
    { institution: institutions[6]._id, name: "HND in Computing", educationLevel: "A/L", description: "Pearson HND in computing programme.", duration: "2 years", requirements: { alStream: "Any", alPasses: 2, otherRequirements: "" } },

    // APIIT Sri Lanka (7)
    { institution: institutions[7]._id, name: "BSc (Hons) Computer Science", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["IT / Computing", "Software Engineering", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "Staffordshire University UK degree in computer science.", duration: "3 years", requirements: { gpa: 2.5, requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream) or APIIT foundation" } },
    { institution: institutions[7]._id, name: "BSc (Hons) Software Engineering", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["IT / Computing", "Software Engineering", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "Software engineering degree with mobile app development focus.", duration: "3 years", requirements: { gpa: 2.5, requiredField: "IT / Computing", otherRequirements: "3 passes in A/L (any stream) or APIIT foundation" } },
    { institution: institutions[7]._id, name: "Foundation in IT", educationLevel: "O/L", description: "Foundation programme for O/L students.", duration: "1 year", requirements: { olPasses: 6, olMandatorySubjects: ["Mathematics", "English"], otherRequirements: "" } },
    { institution: institutions[7]._id, name: "Diploma in Business Administration", educationLevel: "O/L", description: "Business diploma for O/L qualified students.", duration: "1 year", requirements: { olPasses: 6, olMandatorySubjects: ["Mathematics", "English"], otherRequirements: "" } },

    // KDU (8)
    { institution: institutions[8]._id, name: "BSc in Defence and Strategic Studies", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "Defence university degree with IT components.", duration: "3 years", requirements: { gpa: 2.0, requiredField: "Any", otherRequirements: "3 passes in A/L + defence clearance" } },
    { institution: institutions[8]._id, name: "BSc in Management and Information Technology", educationLevel: "Bachelor", entryType: "Normal Entry", acceptedFields: ["Business / Management", "IT / Computing", "Any"], acceptedQualificationTypes: [], acceptedQualificationNames: [], description: "Management and IT combined degree programme.", duration: "4 years", requirements: { gpa: 2.0, requiredField: "Any", otherRequirements: "3 passes in A/L (any stream)" } },
    { institution: institutions[8]._id, name: "Diploma in Logistics Management", educationLevel: "A/L", description: "Logistics diploma for A/L qualified students.", duration: "1 year", requirements: { alStream: "Any", alPasses: 2, otherRequirements: "" } },
    { institution: institutions[8]._id, name: "Certificate in IT Fundamentals", educationLevel: "O/L", description: "IT certificate for O/L qualified students.", duration: "6 months", requirements: { olPasses: 5, otherRequirements: "" } },

    // Royal Institute Colombo (9)
    { institution: institutions[9]._id, name: "Diploma in Accounting and Finance", educationLevel: "O/L", description: "Accounting diploma for O/L qualified students.", duration: "1 year", requirements: { olPasses: 6, olMandatorySubjects: ["Mathematics", "Commerce"], otherRequirements: "" } },
    { institution: institutions[9]._id, name: "HND in Business", educationLevel: "A/L", description: "Business HND for A/L qualified students.", duration: "2 years", requirements: { alStream: "Commerce", alPasses: 2, otherRequirements: "" } },
    { institution: institutions[9]._id, name: "BSc in Business Management", educationLevel: "Bachelor", entryType: "Direct Entry", acceptedFields: ["Business / Management", "Any"], acceptedQualificationTypes: ["HND", "Diploma", "A/L"], acceptedQualificationNames: ["Pearson HND", "SLIATE HND"], description: "Business management degree programme.", duration: "3 years", requirements: { gpa: 2.0, requiredField: "Business / Management", otherRequirements: "A/L 3 passes or HND completion" } },
    { institution: institutions[9]._id, name: "Foundation in Business", educationLevel: "O/L", description: "Foundation programme for business degree entry.", duration: "1 year", requirements: { olPasses: 6, olMandatorySubjects: ["Mathematics", "English"], otherRequirements: "" } },
  ];

  await Course.insertMany(courses);
  console.log(`Inserted ${courses.length} courses.\n`);
  console.log("Career Pathway test scenarios:");
  console.log("- O/L with 6 passes + Math + English: ~14 courses");
  console.log("- A/L with 2 passes (Any stream): ~8 courses");
  console.log("- A/L Commerce stream with 2 passes: ~9 courses");
  console.log("- Bachelor with GPA 2.5+: ~10 courses\n");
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

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
