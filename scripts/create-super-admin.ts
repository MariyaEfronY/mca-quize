import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import mongoose from "mongoose";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";

import EventAdmin from "../models/EventAdmin";

async function createSuperAdmin() {
  const rl = readline.createInterface({
    input: stdin,
    output: stdout,
  });

  try {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
      throw new Error("MONGODB_URI is missing.");
    }

    const name = (await rl.question("Super Admin Name: ")).trim();
    const email = (await rl.question("Super Admin Email: "))
      .trim()
      .toLowerCase();

    const password = await rl.question("Super Admin Password: ");

    if (name.length < 2) {
      throw new Error("Name must contain at least 2 characters.");
    }

    if (password.length < 12) {
      throw new Error("Password must contain at least 12 characters.");
    }

    await mongoose.connect(uri);

    const existingAdmin = await EventAdmin.findOne({ email });

    if (existingAdmin) {
      throw new Error("An account with this email already exists.");
    }

    // EventAdmin model automatically hashes the password.
    await EventAdmin.create({
      name,
      email,
      password,
      role: "super_admin",
      isActive: true,
    });

    console.log("\nSuper Admin account created successfully.");
    console.log(`Email: ${email}`);
    console.log("Login URL: http://localhost:3000/admin/login");
  } finally {
    rl.close();

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

createSuperAdmin().catch((error) => {
  console.error("Super Admin creation failed:", error.message);
  process.exitCode = 1;
});
