import https from 'https';

const FB_TOKEN = process.env.FB_TOKEN;
const FB_PAGE_ID = process.env.FB_PAGE_ID;
const ANTHROPIC_KEY = process.env.ANTHROPIC_KEY;

// Xác định bài số mấy dựa theo giờ chạy
function getSlotNumber() {
  const hour = new Date().getUTCHours();
  if (hour === 0)  return 1; // 7:00 sáng
  if (hour === 3)  return 2; // 10:30 sáng
  if (hour === 5)  return 3; // 12:00 trưa
  if (hour === 10) return 4; // 17:00 chiều
  if (hour === 13) return 5; // 20:30 tối
  return Math.floor(Math.random() * 5) + 1;
}

const SLOT_TYPES = [
  'Review chi tiết camera, pin, chip của 1 model iPhone cụ thể',
  'So sánh 2 model iPhone giúp khách chọn đúng theo nhu cầu và ngân sách',
  'Bài về chính sách trả góp 0%, thu cũ đổi mới hấp dẫn',
  'Tips sử dụng iPhone hoặc lý do nên mua hàng chính hãng tại cửa hàng',
  'Flash deal – giới thiệu model giá tốt nhất tuần, kêu gọi liên hệ ngay'
];

const PRODUCTS = [
  { name: 'iPhone 13', price: '11.990.000đ' },
  { name: 'iPhone 14', price: '17.990.000đ' },
  { name: 'iPhone 14 Pro Max', price: '27.990.000đ' },
  { name: 'iPhone 15', price: '20.990.000đ' },
  { name: 'iPhone 15 Pro Max', price: '33.990.000đ' },
  { name: 'iPhone 16', price: '22.990.000đ' },
  { name: 'iPhone 16 Pro Max', price: '35.990.000đ' },
];

function callAPI(hostname, path, data, headers) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(data);
    const req = https.request({
      hostname, path, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), ...headers }
    }, (res) => {
      let raw = '';
      res.on('data', d => raw += d);
      res.on('end', () => resolve(JSON.parse(raw)));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function createContent(slot) {
  const type = SLOT_TYPES[slot - 1];
  const productList = PRODUCTS.map(p => `- ${p.name}: ${p.price}`).join('\n');

  const prompt = `Bạn là chuyên gia marketing cho cửa hàng điện thoại tại Phan Thiết.
Viết 1 bài đăng Facebook theo yêu cầu sau:

Loại bài: ${type}

Sản phẩm đang bán:
${productList}

Thông tin cửa hàng:
- SĐT/Zalo: 0909 000 000
- Địa chỉ: Phan Thiết, Bình Thuận
- USP: Máy chính hãng – Bảo hành 12 tháng – Trả góp 0%

Yêu cầu:
- Tone chuyên nghiệp, đáng tin cậy
- Dùng emoji phù hợp
- 150–200 từ
- Cuối bài có SĐT + địa chỉ + kêu gọi hành động
- Chỉ trả về nội dung bài viết, không giải thích thêm`;

  const res = await callAPI('api.anthropic.com', '/v1/messages', {
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    messages: [{ role: 'user', content: prompt }]
  }, {
    'x-api-key': ANTHROPIC_KEY,
    'anthropic-version': '2023-06-01'
  });

  if (res.error) throw new Error('Anthropic lỗi: ' + res.error.message);
  return res.content[0].text;
}

async function postToFacebook(content) {
  const res = await callAPI('graph.facebook.com', `/v19.0/${FB_PAGE_ID}/feed`, {
    message: content,
    access_token: FB_TOKEN
  }, {});

  if (res.error) throw new Error('Facebook lỗi: ' + res.error.message);
  return res.id;
}

async function main() {
  console.log('=== iPhone Auto Poster ===');
  console.log('Thời gian UTC:', new Date().toUTCString());

  const slot = getSlotNumber();
  console.log(`Slot ${slot}: ${SLOT_TYPES[slot - 1]}`);

  console.log('Đang tạo nội dung với Claude AI...');
  const content = await createContent(slot);
  console.log('Nội dung:\n' + content);

  console.log('\nĐang đăng lên Facebook...');
  const postId = await postToFacebook(content);
  console.log('✅ Đăng thành công! Post ID:', postId);
}

main().catch(e => {
  console.error('❌ Lỗi:', e.message);
  process.exit(1);
});
