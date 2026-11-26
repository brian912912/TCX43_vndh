import bcrypt from 'bcryptjs';

export const DEMO_PASSWORD = 'Practice123!';

const demoUsers = [
  { id: 'traveler-lan', email: 'lan.traveler@example.test', name: 'Nguyễn Ngọc Lan', role: 'traveler' },
  { id: 'traveler-minh', email: 'minh.traveler@example.test', name: 'Trần Nhật Minh', role: 'traveler' },
  { id: 'traveler-anna', email: 'anna.traveler@example.test', name: 'Anna Nguyễn', role: 'traveler' },
  { id: 'guide-anh', email: 'anh.guide@example.test', name: 'Nguyễn Minh Anh', role: 'guide' },
  { id: 'guide-bao', email: 'bao.guide@example.test', name: 'Trần Quốc Bảo', role: 'guide' },
  { id: 'guide-mai', email: 'mai.guide@example.test', name: 'Lê Thị Mai', role: 'guide' },
  { id: 'guide-huy', email: 'huy.guide@example.test', name: 'Phạm Đức Huy', role: 'guide' },
  { id: 'guide-linh', email: 'linh.guide@example.test', name: 'Võ Khánh Linh', role: 'guide' },
  { id: 'guide-phuc', email: 'phuc.guide@example.test', name: 'Đỗ Minh Phúc', role: 'guide' },
  { id: 'guide-thao', email: 'thao.guide@example.test', name: 'Nguyễn Thu Thảo', role: 'guide' },
  { id: 'guide-nam', email: 'nam.guide@example.test', name: 'Lê Hoàng Nam', role: 'guide' },
  { id: 'guide-yen', email: 'yen.guide@example.test', name: 'Phạm Hải Yến', role: 'guide' },
  { id: 'guide-khoa', email: 'khoa.guide@example.test', name: 'Trần Đăng Khoa', role: 'guide' },
  { id: 'guide-my', email: 'my.guide@example.test', name: 'Đặng Ngọc Mỹ', role: 'guide' },
  { id: 'guide-tuan', email: 'tuan.guide@example.test', name: 'Vũ Anh Tuấn', role: 'guide' },
];

const demoGuides = [
  {
    id: 'guide-anh',
    location: 'Hà Nội',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&auto=format&fit=crop&q=80',
    bio: 'Yêu thích ẩm thực phố cổ và những câu chuyện quanh Hồ Gươm.',
    tags: ['Văn hoá', 'Ẩm thực', 'Lịch sử'],
    languages: ['Tiếng Việt', 'English'],
    rate: 450000,
  },
  {
    id: 'guide-bao',
    location: 'Đà Nẵng',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
    bio: 'Am hiểu bãi biển, bán đảo Sơn Trà và những góc chụp ảnh đẹp.',
    tags: ['Bãi biển', 'Chụp ảnh', 'Thiên nhiên'],
    languages: ['Tiếng Việt', 'English', '한국어'],
    rate: 400000,
  },
  {
    id: 'guide-mai',
    location: 'Hội An',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&auto=format&fit=crop&q=80',
    bio: 'Dẫn tour phố cổ, làng nghề và trải nghiệm nấu ăn địa phương.',
    tags: ['Ẩm thực', 'Văn hoá', 'Lịch sử'],
    languages: ['Tiếng Việt', 'English', 'Français'],
    rate: 500000,
  },
  {
    id: 'guide-huy',
    location: 'TP. Hồ Chí Minh',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&auto=format&fit=crop&q=80',
    bio: 'Khám phá Sài Gòn về đêm, món ăn đường phố và nghệ thuật đô thị.',
    tags: ['Ẩm thực', 'Chụp ảnh', 'Văn hoá'],
    languages: ['Tiếng Việt', 'English'],
    rate: 380000,
  },
  {
    id: 'guide-linh',
    location: 'Huế',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
    bio: 'Kể chuyện cố đô qua lăng tẩm, kiến trúc và ẩm thực cung đình.',
    tags: ['Lịch sử', 'Văn hoá', 'Ẩm thực'],
    languages: ['Tiếng Việt', 'English'],
    rate: 420000,
  },
  {
    id: 'guide-phuc',
    location: 'Ninh Bình',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80',
    bio: 'Đồng hành khám phá Tràng An, Hang Múa và các cung đường đạp xe.',
    tags: ['Thiên nhiên', 'Phiêu lưu', 'Chụp ảnh'],
    languages: ['Tiếng Việt', 'English'],
    rate: 350000,
  },
  {
    id: 'guide-thao',
    location: 'TP. Hồ Chí Minh',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80',
    bio: 'Gợi ý quán ăn gia đình, chợ địa phương và những điểm đến phù hợp cho trẻ nhỏ.',
    tags: ['Ẩm thực', 'Gia đình', 'Đời sống địa phương'],
    languages: ['Tiếng Việt', 'English'],
    rate: 320000,
  },
  {
    id: 'guide-nam',
    location: 'Sa Pa',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80',
    bio: 'Hướng dẫn trekking vừa sức, tìm hiểu văn hóa bản địa và ngắm ruộng bậc thang.',
    tags: ['Trekking', 'Văn hoá', 'Thiên nhiên'],
    languages: ['Tiếng Việt', 'English'],
    rate: 550000,
  },
  {
    id: 'guide-yen',
    location: 'Đà Lạt',
    avatar: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=400&auto=format&fit=crop&q=80',
    bio: 'Thiết kế lịch trình ngắm cảnh, cà phê và vườn địa phương theo nhịp điệu thư thả.',
    tags: ['Thiên nhiên', 'Cà phê', 'Chụp ảnh'],
    languages: ['Tiếng Việt', 'English', '日本語'],
    rate: 360000,
  },
  {
    id: 'guide-khoa',
    location: 'Cần Thơ',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80',
    bio: 'Khám phá chợ nổi, vườn trái cây và văn hóa sông nước miền Tây.',
    tags: ['Sông nước', 'Ẩm thực', 'Văn hoá'],
    languages: ['Tiếng Việt', 'English'],
    rate: 330000,
  },
  {
    id: 'guide-my',
    location: 'Quy Nhơn',
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=400&auto=format&fit=crop&q=80',
    bio: 'Đồng hành khám phá cung đường biển, làng chài và món ngon Bình Định.',
    tags: ['Bãi biển', 'Ẩm thực', 'Thiên nhiên'],
    languages: ['Tiếng Việt', 'English', '한국어'],
    rate: 390000,
  },
  {
    id: 'guide-tuan',
    location: 'Hà Giang',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80',
    bio: 'Lên lịch trình an toàn trên cung đường Hà Giang, ưu tiên trải nghiệm và nghỉ ngơi hợp lý.',
    tags: ['Phiêu lưu', 'Thiên nhiên', 'Văn hoá'],
    languages: ['Tiếng Việt', 'English'],
    rate: 600000,
  },
];

export async function seedDemoData(db) {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const createdAt = new Date().toISOString();
  await Promise.all(demoUsers.map((user) => db.collection('users').updateOne(
    { id: user.id },
    { $setOnInsert: { ...user, password_hash: passwordHash, created_at: createdAt } },
    { upsert: true }
  )));
  await Promise.all(demoGuides.map((guide) => db.collection('guides').updateOne(
    { user_id: guide.id },
    {
      $setOnInsert: {
        user_id: guide.id,
        location: guide.location,
        avatar: guide.avatar,
        bio: guide.bio,
        tags: guide.tags,
        languages: guide.languages,
        hourly_rate_vnd: guide.rate,
        profile_completed: true,
        is_demo: true,
      },
      $set: { profile_completed: true, is_demo: true },
    },
    { upsert: true }
  )));

  const availabilityRecords = [];
  for (const guide of demoGuides) {
    for (let offset = 1; offset <= 45; offset += 1) {
      const date = new Date();
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() + offset);
      if ([1, 2, 3, 4, 5].includes(date.getUTCDay())) {
        availabilityRecords.push({
          updateOne: {
            filter: { guide_id: guide.id, date: date.toISOString().slice(0, 10) },
            update: { $setOnInsert: { guide_id: guide.id, date: date.toISOString().slice(0, 10), status: 'available' } },
            upsert: true,
          },
        });
      }
    }
  }
  if (availabilityRecords.length) {
    await db.collection('guide_availability').bulkWrite(availabilityRecords, { ordered: true });
  }

  return { users: demoUsers.length, guides: demoGuides.length };
}

export async function seedOwnerAccount(db, env = process.env) {
  const email = String(env.OWNER_EMAIL || '').trim().toLowerCase();
  const password = String(env.OWNER_PASSWORD || '');
  if (!email && !password) return false;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 72) {
    throw new Error('OWNER_EMAIL must be valid and OWNER_PASSWORD must be 12-72 characters');
  }
  await db.collection('users').updateOne(
    { email },
    {
      $set: {
        id: 'global-friend-owner',
        email,
        name: String(env.OWNER_NAME || 'Global Friend Admin').trim().slice(0, 100),
        role: 'admin',
        password_hash: await bcrypt.hash(password, 12),
      },
      $setOnInsert: { created_at: new Date().toISOString() },
    },
    { upsert: true }
  );
  return true;
}
