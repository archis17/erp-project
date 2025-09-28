const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Import models
const User = require('../models/User');
const Department = require('../models/Department');
const Course = require('../models/Course');
const Subject = require('../models/Subject');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const Timetable = require('../models/Timetable');
const Notice = require('../models/Notice');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/college-erp', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('✅ Connected to MongoDB for seeding'))
.catch(err => console.error('❌ MongoDB connection error:', err));

// Seed data
const seedData = async () => {
  try {
    console.log('🌱 Starting seed data process...');

    // Clear existing data
    await User.deleteMany({});
    await Department.deleteMany({});
    await Course.deleteMany({});
    await Subject.deleteMany({});
    await Student.deleteMany({});
    await Faculty.deleteMany({});
    await Timetable.deleteMany({});
    await Notice.deleteMany({});

    console.log('🗑️ Cleared existing data');

    // Create departments
    const departments = await Department.insertMany([
      {
        name: 'Computer Science and Engineering',
        code: 'CSE',
        description: 'Department of Computer Science and Engineering',
        contactInfo: {
          phone: '+91-1234567890',
          email: 'cse@college.edu'
        },
        location: {
          building: 'Tech Building',
          floor: '2nd Floor',
          rooms: ['CSE-201', 'CSE-202', 'CSE-203']
        },
        budget: 5000000,
        facilities: [
          { name: 'Computer Lab 1', description: 'Main computer laboratory', capacity: 50 },
          { name: 'Computer Lab 2', description: 'Advanced computing lab', capacity: 30 },
          { name: 'Project Lab', description: 'Final year project laboratory', capacity: 20 }
        ]
      },
      {
        name: 'Electronics and Communication Engineering',
        code: 'ECE',
        description: 'Department of Electronics and Communication Engineering',
        contactInfo: {
          phone: '+91-1234567891',
          email: 'ece@college.edu'
        },
        location: {
          building: 'Electronics Building',
          floor: '1st Floor',
          rooms: ['ECE-101', 'ECE-102', 'ECE-103']
        },
        budget: 4000000,
        facilities: [
          { name: 'Electronics Lab', description: 'Basic electronics laboratory', capacity: 40 },
          { name: 'Communication Lab', description: 'Communication systems lab', capacity: 35 },
          { name: 'VLSI Lab', description: 'VLSI design laboratory', capacity: 25 }
        ]
      },
      {
        name: 'Mechanical Engineering',
        code: 'ME',
        description: 'Department of Mechanical Engineering',
        contactInfo: {
          phone: '+91-1234567892',
          email: 'me@college.edu'
        },
        location: {
          building: 'Mechanical Building',
          floor: 'Ground Floor',
          rooms: ['ME-001', 'ME-002', 'ME-003']
        },
        budget: 6000000,
        facilities: [
          { name: 'Workshop', description: 'Mechanical workshop', capacity: 60 },
          { name: 'CAD Lab', description: 'Computer-aided design lab', capacity: 40 },
          { name: 'Thermal Lab', description: 'Thermal engineering laboratory', capacity: 30 }
        ]
      }
    ]);

    console.log('🏢 Created departments');

    // Create users (using individual save() to trigger password hashing)
    const userData = [
      {
        firstName: 'Super',
        lastName: 'Admin',
        email: 'admin@college.edu',
        password: 'admin123',
        role: 'super_admin',
        phone: '+919876543210',
        dateOfBirth: new Date('1980-01-01'),
        gender: 'male',
        address: {
          street: '123 Admin Street',
          city: 'College City',
          state: 'State',
          zipCode: '123456',
          country: 'India'
        }
      },
      {
        firstName: 'John',
        lastName: 'Smith',
        email: 'faculty@college.edu',
        password: 'faculty123',
        role: 'faculty',
        phone: '+919876543211',
        dateOfBirth: new Date('1985-05-15'),
        gender: 'male',
        address: {
          street: '456 Faculty Avenue',
          city: 'College City',
          state: 'State',
          zipCode: '123456',
          country: 'India'
        }
      },
      {
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'student@college.edu',
        password: 'student123',
        role: 'student',
        phone: '+919876543212',
        dateOfBirth: new Date('2000-08-20'),
        gender: 'female',
        address: {
          street: '789 Student Lane',
          city: 'College City',
          state: 'State',
          zipCode: '123456',
          country: 'India'
        }
      },
      {
        firstName: 'Mike',
        lastName: 'Johnson',
        email: 'accounts@college.edu',
        password: 'accounts123',
        role: 'accounts',
        phone: '+919876543213',
        dateOfBirth: new Date('1982-03-10'),
        gender: 'male',
        address: {
          street: '321 Accounts Road',
          city: 'College City',
          state: 'State',
          zipCode: '123456',
          country: 'India'
        }
      }
    ];

    const users = [];
    for (const userInfo of userData) {
      const user = new User(userInfo);
      await user.save(); // This will trigger the password hashing middleware
      users.push(user);
    }

    console.log('👥 Created users');

    // Create courses
    const courses = await Course.insertMany([
      {
        name: 'Bachelor of Technology in Computer Science',
        code: 'BTECH-CSE',
        description: '4-year undergraduate program in Computer Science and Engineering',
        department: departments[0]._id,
        duration: 4,
        totalSemesters: 8,
        credits: 180,
        eligibility: '10+2 with Physics, Chemistry, and Mathematics',
        fees: {
          tuitionFee: 100000,
          otherFees: {
            libraryFee: 5000,
            labFee: 10000,
            examFee: 3000,
            sportsFee: 2000,
            developmentFee: 5000
          }
        },
        intakeCapacity: 120,
        currentIntake: 0
      },
      {
        name: 'Bachelor of Technology in Electronics and Communication',
        code: 'BTECH-ECE',
        description: '4-year undergraduate program in Electronics and Communication Engineering',
        department: departments[1]._id,
        duration: 4,
        totalSemesters: 8,
        credits: 180,
        eligibility: '10+2 with Physics, Chemistry, and Mathematics',
        fees: {
          tuitionFee: 95000,
          otherFees: {
            libraryFee: 5000,
            labFee: 12000,
            examFee: 3000,
            sportsFee: 2000,
            developmentFee: 5000
          }
        },
        intakeCapacity: 100,
        currentIntake: 0
      },
      {
        name: 'Bachelor of Technology in Mechanical Engineering',
        code: 'BTECH-ME',
        description: '4-year undergraduate program in Mechanical Engineering',
        department: departments[2]._id,
        duration: 4,
        totalSemesters: 8,
        credits: 180,
        eligibility: '10+2 with Physics, Chemistry, and Mathematics',
        fees: {
          tuitionFee: 90000,
          otherFees: {
            libraryFee: 5000,
            labFee: 15000,
            examFee: 3000,
            sportsFee: 2000,
            developmentFee: 5000
          }
        },
        intakeCapacity: 80,
        currentIntake: 0
      }
    ]);

    console.log('📚 Created courses');

    // Create faculty
    const faculty = await Faculty.insertMany([
      {
        user: users[1]._id,
        employeeId: 'FAC001',
        joiningDate: new Date('2020-01-01'),
        designation: 'professor',
        qualification: 'Ph.D. in Computer Science',
        specialization: 'Machine Learning',
        experience: 15,
        department: departments[0]._id,
        salary: 120000,
        workSchedule: {
          startTime: '09:00',
          endTime: '17:00',
          workingDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
        },
        officeLocation: {
          building: 'Tech Building',
          room: 'CSE-201',
          floor: '2nd Floor'
        }
      }
    ]);

    console.log('👨‍🏫 Created faculty');

    // Create subjects
    const subjects = await Subject.insertMany([
      {
        name: 'Data Structures and Algorithms',
        code: 'CS201',
        description: 'Introduction to data structures and algorithm design',
        department: departments[0]._id,
        course: courses[0]._id,
        semester: 3,
        credits: 4,
        type: 'theory',
        faculty: faculty[0]._id,
        objectives: [
          'Understand fundamental data structures',
          'Learn algorithm design techniques',
          'Analyze time and space complexity'
        ],
        outcomes: [
          'Design efficient algorithms',
          'Implement data structures',
          'Analyze algorithm performance'
        ],
        syllabus: 'Arrays, Linked Lists, Stacks, Queues, Trees, Graphs, Sorting, Searching',
        textbooks: [
          {
            title: 'Introduction to Algorithms',
            author: 'Thomas H. Cormen',
            publisher: 'MIT Press',
            edition: '3rd Edition'
          }
        ],
        references: [
          {
            title: 'Data Structures and Algorithms in Java',
            author: 'Robert Lafore',
            publisher: 'Sams Publishing',
            edition: '2nd Edition'
          }
        ],
        assessment: {
          internal: 30,
          external: 70,
          total: 100
        }
      },
      {
        name: 'Database Management Systems',
        code: 'CS202',
        description: 'Introduction to database concepts and SQL',
        department: departments[0]._id,
        course: courses[0]._id,
        semester: 4,
        credits: 4,
        type: 'theory',
        faculty: faculty[0]._id,
        objectives: [
          'Understand database concepts',
          'Learn SQL programming',
          'Design normalized databases'
        ],
        outcomes: [
          'Design database schemas',
          'Write complex SQL queries',
          'Implement database applications'
        ],
        syllabus: 'ER Model, Relational Model, SQL, Normalization, Transactions',
        textbooks: [
          {
            title: 'Database System Concepts',
            author: 'Abraham Silberschatz',
            publisher: 'McGraw-Hill',
            edition: '6th Edition'
          }
        ],
        assessment: {
          internal: 30,
          external: 70,
          total: 100
        }
      }
    ]);

    console.log('📖 Created subjects');

    // Create students
    const students = await Student.insertMany([
      {
        user: users[2]._id,
        studentId: 'STU001',
        enrollmentDate: new Date('2023-07-01'),
        currentSemester: 3,
        academicYear: '2023-24',
        course: courses[0]._id,
        department: departments[0]._id,
        guardianName: 'Robert Doe',
        guardianPhone: '+91-9876543214',
        guardianEmail: 'robert.doe@email.com',
        guardianRelation: 'father',
        emergencyContact: {
          name: 'Mary Doe',
          phone: '+91-9876543215',
          relation: 'mother'
        },
        bloodGroup: 'O+',
        medicalHistory: 'No known medical conditions'
      }
    ]);

    console.log('👩‍🎓 Created students');

    // Create notices
    const notices = await Notice.insertMany([
      {
        title: 'Welcome to New Academic Year 2023-24',
        content: 'We welcome all students to the new academic year. Classes will commence from July 15, 2023.',
        type: 'general',
        priority: 'high',
        targetAudience: ['all'],
        publishedBy: users[0]._id,
        validFrom: new Date('2023-07-01'),
        validUntil: new Date('2023-12-31'),
        tags: ['welcome', 'academic year', '2023-24']
      },
      {
        title: 'Mid-term Examination Schedule',
        content: 'Mid-term examinations will be conducted from October 15-25, 2023. Please check the detailed schedule.',
        type: 'examination',
        priority: 'urgent',
        targetAudience: ['students'],
        publishedBy: users[0]._id,
        validFrom: new Date('2023-09-01'),
        validUntil: new Date('2023-10-30'),
        tags: ['examination', 'mid-term', 'schedule']
      },
      {
        title: 'Faculty Meeting - Department Heads',
        content: 'Monthly faculty meeting for department heads scheduled for September 5, 2023 at 2:00 PM.',
        type: 'general',
        priority: 'medium',
        targetAudience: ['faculty'],
        publishedBy: users[0]._id,
        validFrom: new Date('2023-08-25'),
        validUntil: new Date('2023-09-10'),
        tags: ['meeting', 'faculty', 'department heads']
      }
    ]);

    console.log('📢 Created notices');

    // Create timetable
    const timetable = await Timetable.create({
      title: 'CSE 3rd Semester Timetable 2023-24',
      course: courses[0]._id,
      semester: 3,
      academicYear: '2023-24',
      schedule: [
        {
          day: 'monday',
          periods: [
            {
              periodNumber: 1,
              startTime: '09:00',
              endTime: '10:00',
              subject: subjects[0]._id,
              faculty: faculty[0]._id,
              room: 'CSE-201',
              type: 'theory'
            },
            {
              periodNumber: 2,
              startTime: '10:00',
              endTime: '11:00',
              subject: subjects[1]._id,
              faculty: faculty[0]._id,
              room: 'CSE-202',
              type: 'theory'
            }
          ]
        },
        {
          day: 'tuesday',
          periods: [
            {
              periodNumber: 1,
              startTime: '09:00',
              endTime: '10:00',
              subject: subjects[0]._id,
              faculty: faculty[0]._id,
              room: 'CSE-201',
              type: 'theory'
            }
          ]
        }
      ],
      breaks: [
        {
          name: 'Tea Break',
          startTime: '10:00',
          endTime: '10:15',
          days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
        },
        {
          name: 'Lunch Break',
          startTime: '12:30',
          endTime: '13:30',
          days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
        }
      ],
      validFrom: new Date('2023-07-15'),
      validUntil: new Date('2023-12-15'),
      createdBy: users[0]._id
    });

    console.log('📅 Created timetable');

    // Update department head
    await Department.findByIdAndUpdate(departments[0]._id, {
      headOfDepartment: faculty[0]._id
    });

    // Update course subjects
    await Course.findByIdAndUpdate(courses[0]._id, {
      subjects: [subjects[0]._id, subjects[1]._id]
    });

    // Update faculty subjects
    await Faculty.findByIdAndUpdate(faculty[0]._id, {
      subjects: [subjects[0]._id, subjects[1]._id]
    });

    console.log('🔗 Updated relationships');

    console.log('✅ Seed data created successfully!');
    console.log('\n📋 Default Login Credentials:');
    console.log('Super Admin: admin@college.edu / admin123');
    console.log('Faculty: faculty@college.edu / faculty123');
    console.log('Student: student@college.edu / student123');
    console.log('Accounts: accounts@college.edu / accounts123');

  } catch (error) {
    console.error('❌ Error seeding data:', error);
  } finally {
    mongoose.connection.close();
    console.log('🔌 Database connection closed');
  }
};

// Run seed function
seedData();
