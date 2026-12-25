// Creates the first admin account from ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD.
// Public sign-up can only create customers, so this is the secure initial setup.
// Usage: npm run create-admin
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { User } from '../src/modules/user/user.model.js';
import { userService } from '../src/modules/user/user.service.js';

const run = async () => {
  const { name, email, password } = env.admin;
  if (!email || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first');

  await connectDB();
  const existing = await User.findOne({ email });

  if (existing) {
    existing.role = 'ADMIN';
    existing.status = 'ACTIVE';
    await existing.save();
    console.log(`${email} already exists - role set to ADMIN`);
  } else {
    await userService.createCredentialUser({ name, email, password, role: 'ADMIN' });
    console.log(`Admin created: ${email}`);
  }
};

run()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
