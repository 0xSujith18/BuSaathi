import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/shared/utils/password";

const prisma = new PrismaClient();

const ROUTES_SEED = [
  {
    name: "Kinathukadavu to College",
    description: "Morning and evening campus shuttle via Kinathukadavu corridor",
    stops: [
      { name: "Kinathukadavu Bus Stand", latitude: 10.8236, longitude: 77.0128 },
      { name: "Aachipatti Junction", latitude: 10.835, longitude: 77.01 },
      { name: "Vadasithur", latitude: 10.847, longitude: 77.007 },
      { name: "Eshwar Nagar", latitude: 10.859, longitude: 77.005 },
      { name: "Sri Eshwar College", latitude: 10.87, longitude: 77.004 },
    ],
  },
  {
    name: "Pollachi to College",
    description: "Campus shuttle along Pollachi–Kinathukadavu highway",
    stops: [
      { name: "Pollachi Bus Stand", latitude: 10.6609, longitude: 77.0048 },
      { name: "Mahalingapuram", latitude: 10.676, longitude: 77.011 },
      { name: "Sethumadai Road", latitude: 10.73, longitude: 77.015 },
      { name: "Kinathukadavu Bypass", latitude: 10.8236, longitude: 77.0128 },
      { name: "Sri Eshwar College", latitude: 10.87, longitude: 77.004 },
    ],
  },
  {
    name: "Coimbatore to College",
    description: "Coimbatore city corridor shuttle",
    stops: [
      { name: "Gandhipuram", latitude: 11.0183, longitude: 76.9725 },
      { name: "Ukkadam", latitude: 10.989, longitude: 76.961 },
      { name: "Eachanari", latitude: 10.925, longitude: 76.983 },
      { name: "Madukkarai Road", latitude: 10.9, longitude: 76.995 },
      { name: "Sri Eshwar College", latitude: 10.87, longitude: 77.004 },
    ],
  },
];

async function main() {
  const seedPassword = process.env.SEED_DEFAULT_PASSWORD;
  if (!seedPassword || seedPassword.length < 8) {
    throw new Error(
      "SEED_DEFAULT_PASSWORD must be set (>= 8 chars) in environment before running prisma db seed.",
    );
  }

  const passwordHash = await hashPassword(seedPassword);

  await prisma.user.upsert({
    where: { email: "admin@sece.ac.in" },
    update: { name: "Transport Administrator", role: "ADMIN", isActive: true },
    create: {
      name: "Transport Administrator",
      email: "admin@sece.ac.in",
      passwordHash,
      role: "ADMIN",
      phone: "9000000000",
    },
  });

  const driversSeed = [
    {
      name: "Murugan K",
      email: "murugan.driver@sece.ac.in",
      phone: "9000000011",
      employeeId: "DRV-001",
      busNumber: "SECE-01",
      plate: "TN 38 AB 1201",
      capacity: 48,
      routeName: "Pollachi to College",
      preferredLanguage: "TAMIL" as const,
    },
    {
      name: "Selvam R",
      email: "selvam.driver@sece.ac.in",
      phone: "9000000012",
      employeeId: "DRV-002",
      busNumber: "SECE-02",
      plate: "TN 38 AB 1202",
      capacity: 45,
      routeName: "Kinathukadavu to College",
      preferredLanguage: "ENGLISH" as const,
    },
    {
      name: "Prakash S",
      email: "prakash.driver@sece.ac.in",
      phone: "9000000013",
      employeeId: "DRV-003",
      busNumber: "SECE-03",
      plate: "TN 38 AB 1203",
      capacity: 50,
      routeName: "Coimbatore to College",
      preferredLanguage: "TAMIL" as const,
    },
  ];

  const routesByName = new Map<string, { id: string; stopIds: string[] }>();

  for (const r of ROUTES_SEED) {
    const route = await prisma.route.upsert({
      where: { name: r.name },
      update: { description: r.description, isActive: true },
      create: { name: r.name, description: r.description, isActive: true },
    });

    const stopIds: string[] = [];
    for (let idx = 0; idx < r.stops.length; idx++) {
      const s = r.stops[idx];
      const stop = await prisma.stop.upsert({
        where: { routeId_sequence: { routeId: route.id, sequence: idx + 1 } },
        update: { name: s.name, latitude: s.latitude, longitude: s.longitude },
        create: {
          routeId: route.id,
          name: s.name,
          latitude: s.latitude,
          longitude: s.longitude,
          sequence: idx + 1,
        },
      });
      stopIds.push(stop.id);
    }

    routesByName.set(r.name, { id: route.id, stopIds });
  }

  for (const d of driversSeed) {
    const driver = await prisma.user.upsert({
      where: { email: d.email },
      update: { name: d.name, phone: d.phone, role: "DRIVER", isActive: true },
      create: {
        name: d.name,
        email: d.email,
        passwordHash,
        role: "DRIVER",
        phone: d.phone,
      },
    });

    await prisma.driverProfile.upsert({
      where: { userId: driver.id },
      update: { employeeId: d.employeeId, preferredLanguage: d.preferredLanguage, isAvailable: true },
      create: {
        userId: driver.id,
        employeeId: d.employeeId,
        preferredLanguage: d.preferredLanguage,
        isAvailable: true,
      },
    });

    const routeInfo = routesByName.get(d.routeName);
    await prisma.bus.upsert({
      where: { number: d.busNumber },
      update: {
        plate: d.plate,
        capacity: d.capacity,
        assignedDriverId: driver.id,
        assignedRouteId: routeInfo?.id ?? null,
        isActive: true,
      },
      create: {
        number: d.busNumber,
        plate: d.plate,
        capacity: d.capacity,
        assignedDriverId: driver.id,
        assignedRouteId: routeInfo?.id ?? null,
        isActive: true,
      },
    });
  }

  const student = await prisma.user.upsert({
    where: { email: "student@sece.ac.in" },
    update: { name: "Arun Kumar", role: "STUDENT", isActive: true },
    create: {
      name: "Arun Kumar",
      email: "student@sece.ac.in",
      passwordHash,
      role: "STUDENT",
      registerNumber: "22CS001",
      department: "CSE",
      year: 3,
      phone: "9876543210",
    },
  });

  const bus02 = await prisma.bus.findUnique({ where: { number: "SECE-02" } });
  const kinRoute = routesByName.get("Kinathukadavu to College");
  if (bus02 && kinRoute && kinRoute.stopIds[3]) {
    await prisma.studentAssignment.upsert({
      where: { studentId: student.id },
      update: { busId: bus02.id, routeId: kinRoute.id, stopId: kinRoute.stopIds[3] },
      create: {
        studentId: student.id,
        busId: bus02.id,
        routeId: kinRoute.id,
        stopId: kinRoute.stopIds[3],
      },
    });
  }

  console.log("Seeded BusSaathi initial transport data successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
