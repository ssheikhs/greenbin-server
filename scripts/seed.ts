// Seeds the base data: admin, demo operator/customer accounts, waste categories,
// service areas and recycling centers. Run `npm run seed:demo` to also add
// sample collection requests (from the last few months) so the dashboards and
// charts have data. Demo payments use provider "DEMO" and are not real.
import { Types } from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Area } from '../src/modules/area/area.model.js';
import { Category } from '../src/modules/category/category.model.js';
import { Payment } from '../src/modules/payment/payment.model.js';
import { RecyclingCenter } from '../src/modules/recycling-center/recycling-center.model.js';
import { CollectionRequest } from '../src/modules/request/request.model.js';
import { TIME_SLOTS, type RequestStatus } from '../src/modules/request/request.constants.js';
import { User } from '../src/modules/user/user.model.js';
import { userService } from '../src/modules/user/user.service.js';

const withDemo = process.argv.includes('--demo');

const categories = [
  {
    name: 'Plastic',
    slug: 'plastic',
    description: 'Bottles, containers, packaging and other household plastic that can be sorted and recycled into new products.',
    image: '/images/categories/plastic.jpg',
    pricePerKg: 25,
    examples: ['PET bottles', 'Food containers', 'Shampoo bottles', 'Plastic bags', 'Buckets'],
  },
  {
    name: 'Paper & Cardboard',
    slug: 'paper-cardboard',
    description: 'Clean, dry paper and cardboard from homes and offices, pulped and turned into recycled paper.',
    image: '/images/categories/paper.jpg',
    pricePerKg: 15,
    examples: ['Newspapers', 'Cartons', 'Office paper', 'Books', 'Egg trays'],
  },
  {
    name: 'Glass',
    slug: 'glass',
    description: 'Glass bottles and jars that are crushed into cullet and melted again without losing quality.',
    image: '/images/categories/glass.jpg',
    pricePerKg: 20,
    examples: ['Beverage bottles', 'Jam jars', 'Sauce bottles', 'Perfume bottles'],
  },
  {
    name: 'Metal',
    slug: 'metal',
    description: 'Aluminium, steel and other scrap metal that is melted down and reused by industry.',
    image: '/images/categories/metal.jpg',
    pricePerKg: 30,
    examples: ['Soda cans', 'Tin cans', 'Old utensils', 'Scrap iron', 'Copper wire'],
  },
  {
    name: 'E-Waste',
    slug: 'e-waste',
    description: 'Old electronics handled safely so valuable parts are recovered and toxic parts are kept out of landfills.',
    image: '/images/categories/ewaste.jpg',
    pricePerKg: 60,
    examples: ['Old phones', 'Chargers', 'Keyboards', 'Circuit boards', 'Small appliances'],
  },
  {
    name: 'Organic Waste',
    slug: 'organic-waste',
    description: 'Kitchen and garden waste that is composted into natural fertilizer instead of rotting in a dump.',
    image: '/images/categories/organic.jpg',
    pricePerKg: 10,
    examples: ['Vegetable peels', 'Fruit waste', 'Leaves', 'Tea leaves', 'Garden trimmings'],
  },
];

const areas = [
  { name: 'Dhanmondi', city: 'Dhaka', description: 'Residential and commercial area around Dhanmondi Lake.' },
  { name: 'Gulshan', city: 'Dhaka', description: 'Gulshan 1 and 2, including nearby offices.' },
  { name: 'Mirpur', city: 'Dhaka', description: 'Mirpur sections 1 to 14.' },
  { name: 'Uttara', city: 'Dhaka', description: 'Uttara sectors 1 to 18.' },
  { name: 'Chashara', city: 'Narayanganj', description: 'Chashara and the city centre of Narayanganj.' },
  { name: 'Fatullah', city: 'Narayanganj', description: 'Fatullah and nearby industrial areas.' },
];

const centers = [
  { name: 'Dhaka Green Recycling Hub', address: 'Tejgaon Industrial Area', city: 'Dhaka', phone: '+8801700000001', slugs: ['plastic', 'paper-cardboard', 'glass'] },
  { name: 'Metro Metal & E-Waste Recovery', address: 'Shyampur', city: 'Dhaka', phone: '+8801700000002', slugs: ['metal', 'e-waste'] },
  { name: 'Narayanganj Compost Center', address: 'Fatullah', city: 'Narayanganj', phone: '+8801700000003', slugs: ['organic-waste', 'paper-cardboard'] },
];

const demoUsers = [
  { name: 'Rahim Operator', email: 'operator@greenbin.com', password: 'Operator@123', phone: '+8801711111111', role: 'OPERATOR' as const },
  { name: 'Karim Operator', email: 'operator2@greenbin.com', password: 'Operator@123', phone: '+8801722222222', role: 'OPERATOR' as const },
  { name: 'Nusrat Customer', email: 'customer@greenbin.com', password: 'Customer@123', phone: '+8801733333333', role: 'CUSTOMER' as const },
  { name: 'Tanvir Customer', email: 'customer2@greenbin.com', password: 'Customer@123', phone: '+8801744444444', role: 'CUSTOMER' as const },
];

const ensureUser = async (input: { name: string; email: string; password: string; phone?: string; role: 'ADMIN' | 'OPERATOR' | 'CUSTOMER' }) => {
  const existing = await User.findOne({ email: input.email });
  if (existing) return existing;
  const user = await userService.createCredentialUser(input);
  console.log(`  + ${input.role.toLowerCase()} ${input.email}`);
  return user;
};

const pick = <T>(list: readonly T[], i: number) => list[i % list.length];
const round = (n: number) => Math.round(n * 100) / 100;

const seedDemoRequests = async () => {
  if (await CollectionRequest.exists({ requestNumber: /^GB-DEMO-/ })) {
    console.log('  demo requests already exist, skipped');
    return;
  }
  const [cats, areaDocs, centerDocs, operators, customers] = await Promise.all([
    Category.find().lean(),
    Area.find().lean(),
    RecyclingCenter.find().lean(),
    User.find({ role: 'OPERATOR' }).lean(),
    User.find({ role: 'CUSTOMER' }).lean(),
  ]);

  // a spread of statuses so every chart and table has something to show
  const plan: RequestStatus[] = [
    'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED',
    'PAID', 'PAID', 'AWAITING_PAYMENT', 'COLLECTED', 'SCHEDULED', 'SCHEDULED', 'APPROVED', 'REQUESTED',
    'REQUESTED', 'REQUESTED', 'REJECTED', 'CANCELLED',
  ];

  for (let i = 0; i < plan.length; i++) {
    const status = plan[i];
    const customer = pick(customers, i);
    const operator = pick(operators, i);
    const area = pick(areaDocs, i);
    const monthsAgo = status === 'COMPLETED' ? i % 6 : 0;
    const created = new Date();
    created.setMonth(created.getMonth() - monthsAgo);
    created.setDate(Math.max(1, created.getDate() - (i % 5)));

    const chosen = [pick(cats, i), pick(cats, i + 2)];
    if (i % 3 === 0) chosen.push(pick(cats, i + 4));

    const collected = ['COLLECTED', 'AWAITING_PAYMENT', 'PAID', 'COMPLETED'].includes(status);
    const processed = status === 'COMPLETED';
    const assigned = !['REQUESTED', 'REJECTED', 'CANCELLED'].includes(status);

    const items = chosen.map((c, j) => {
      const estimated = 3 + ((i + j * 4) % 12);
      const actual = collected ? round(estimated * (0.85 + ((i + j) % 4) * 0.08)) : null;
      const recyclable = processed && actual !== null ? round(actual * (0.6 + ((i + j) % 4) * 0.08)) : null;
      const center = centerDocs.find((ct) => ct.acceptedCategories.some((id) => String(id) === String(c._id)));
      return {
        _id: new Types.ObjectId(),
        category: c._id,
        categoryName: c.name,
        categoryImage: c.image,
        unitPrice: c.pricePerKg,
        estimatedWeight: estimated,
        description: '',
        wasteImage: '',
        actualWeight: actual,
        lineTotal: actual !== null ? round(actual * c.pricePerKg) : null,
        recyclableWeight: recyclable,
        nonRecyclableWeight: recyclable !== null && actual !== null ? round(actual - recyclable) : null,
        recyclingCenter: processed ? center?._id ?? null : null,
        recyclingCenterName: processed ? center?.name ?? '' : '',
        processingNotes: processed ? 'Sorted at the hub and sent for recycling' : '',
        processingStatus: processed ? 'PROCESSED' : 'PENDING',
        processedAt: processed ? created : null,
      };
    });

    const estimatedFee = round(items.reduce((s, it) => s + it.estimatedWeight * it.unitPrice, 0));
    const finalFee = collected ? round(items.reduce((s, it) => s + (it.lineTotal ?? 0), 0)) : null;
    const paid = status === 'PAID' || status === 'COMPLETED';
    const requestNumber = `GB-DEMO-${String(i + 1).padStart(3, '0')}`;
    const _id = new Types.ObjectId();
    const transactionId = paid ? `demo_pi_${requestNumber}` : '';

    const timeline = [{ status: 'REQUESTED', by: customer.name, note: 'Collection request submitted', at: created }];
    if (status === 'REJECTED') timeline.push({ status: 'REJECTED', by: env.admin.name, note: 'Area temporarily not served', at: created });
    if (status === 'CANCELLED') timeline.push({ status: 'CANCELLED', by: customer.name, note: 'Cancelled by customer', at: created });
    if (assigned) timeline.push({ status: 'APPROVED', by: env.admin.name, note: `Approved and assigned to ${operator.name}`, at: created });
    if (assigned && status !== 'APPROVED') timeline.push({ status: 'SCHEDULED', by: operator.name, note: 'Pickup scheduled', at: created });
    if (collected) timeline.push({ status: 'COLLECTED', by: operator.name, note: 'Waste collected', at: created });
    if (['AWAITING_PAYMENT', 'PAID', 'COMPLETED'].includes(status)) timeline.push({ status: 'AWAITING_PAYMENT', by: operator.name, note: `Final fee confirmed: ${finalFee} BDT`, at: created });
    if (paid) timeline.push({ status: 'PAID', by: customer.name, note: `Paid ${finalFee} BDT`, at: created });
    if (processed) timeline.push({ status: 'COMPLETED', by: operator.name, note: 'Processing finished', at: created });

    await CollectionRequest.collection.insertOne({
      _id,
      requestNumber,
      customer: { id: customer._id, name: customer.name, email: customer.email, phone: customer.phone ?? '' },
      operator: assigned ? { id: operator._id, name: operator.name, email: operator.email, phone: operator.phone ?? '' } : null,
      items,
      pickup: {
        address: `House ${10 + i}, Road ${3 + (i % 7)}`,
        area: area._id,
        areaName: area.name,
        city: area.city,
        preferredDate: created,
        preferredTimeSlot: pick(TIME_SLOTS, i),
        instructions: i % 2 ? 'Call before arriving' : '',
      },
      schedule: assigned && status !== 'APPROVED' ? { date: created, timeSlot: pick(TIME_SLOTS, i) } : { date: null, timeSlot: '' },
      collectionInfo: { collectedAt: collected ? created : null, notes: collected ? 'Collected from the gate' : '', proofImage: '' },
      estimatedFee,
      finalFee,
      status,
      paymentStatus: paid ? 'PAID' : 'UNPAID',
      paidAt: paid ? created : null,
      transactionId,
      rejectionReason: status === 'REJECTED' ? 'Area temporarily not served' : '',
      cancellationReason: status === 'CANCELLED' ? 'Cancelled by customer' : '',
      approvedAt: assigned ? created : null,
      completedAt: processed ? created : null,
      timeline,
      createdAt: created,
      updatedAt: created,
    });

    if (paid) {
      await Payment.collection.insertOne({
        request: _id,
        requestNumber,
        customer: customer._id,
        customerName: customer.name,
        customerEmail: customer.email,
        amount: finalFee,
        currency: env.stripe.currency.toUpperCase(),
        provider: 'DEMO',
        method: 'card',
        sessionId: `demo_cs_${requestNumber}`,
        transactionId,
        status: 'PAID',
        paidAt: created,
        failureReason: '',
        createdAt: created,
        updatedAt: created,
      });
    }
  }
  console.log(`  + ${plan.length} demo collection requests`);
};

const run = async () => {
  await connectDB();
  // build unique indexes before inserting
  await Promise.all([User, Category, Area, RecyclingCenter, CollectionRequest, Payment].map((m) => m.init()));

  console.log('Accounts');
  if (env.admin.email && env.admin.password) {
    const admin = await ensureUser({ ...env.admin, role: 'ADMIN' });
    if (admin.role !== 'ADMIN') await User.updateOne({ _id: admin._id }, { role: 'ADMIN' });
  } else {
    console.log('  ! ADMIN_EMAIL / ADMIN_PASSWORD not set, admin skipped');
  }
  for (const user of demoUsers) await ensureUser(user);

  console.log('Categories');
  for (const c of categories) {
    await Category.updateOne({ slug: c.slug }, { $setOnInsert: { ...c, isActive: true } }, { upsert: true });
    // keep the bundled photo in sync unless an admin uploaded a custom one
    await Category.updateOne({ slug: c.slug, image: { $regex: '^/images/categories/' } }, { $set: { image: c.image } });
  }

  console.log('Service areas');
  for (const a of areas) {
    await Area.updateOne({ name: a.name, city: a.city }, { $setOnInsert: { ...a, isActive: true } }, { upsert: true });
  }

  console.log('Recycling centers');
  for (const { slugs, ...center } of centers) {
    const accepted = await Category.find({ slug: { $in: slugs } }).select('_id').lean();
    await RecyclingCenter.updateOne(
      { name: center.name },
      { $setOnInsert: { ...center, acceptedCategories: accepted.map((c) => c._id), isActive: true } },
      { upsert: true }
    );
  }

  if (withDemo) {
    console.log('Demo requests');
    await seedDemoRequests();
  }
  console.log('Done');
};

run()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
