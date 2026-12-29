const ENGLISH = [
  'a', 'about', 'after', 'all', 'also', 'am', 'an', 'and', 'any', 'are', 'as', 'at', 'be', 'because', 'been', 'before',
  'being', 'both', 'but', 'by', 'can', 'could', 'did', 'do', 'does', 'done', 'each', 'even', 'every', 'for', 'from', 'get',
  'got', 'had', 'has', 'have', 'he', 'her', 'here', 'him', 'his', 'how', 'i', 'if', 'im', 'in', 'into', 'is', 'it', 'its',
  'just', 'me', 'more', 'most', 'much', 'my', 'no', 'not', 'now', 'of', 'off', 'ok', 'on', 'once', 'one', 'only', 'or',
  'other', 'our', 'out', 'over', 'please', 'really', 'same', 'she', 'should', 'so', 'some', 'still', 'such', 'than', 'that',
  'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those', 'to', 'too', 'up', 'us', 'very', 'was', 'we',
  'well', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'why', 'will', 'with', 'would', 'yes', 'you', 'your',
  'dont', 'didnt', 'thanks', 'thank',
];

const INDONESIAN = [
  'ada', 'adalah', 'agar', 'aja', 'akan', 'aku', 'anda', 'apa', 'apakah', 'atau', 'bagi', 'bahwa', 'banget', 'banyak',
  'baru', 'beberapa', 'begitu', 'belum', 'benar', 'bisa', 'boleh', 'buat', 'bukan', 'cuma', 'dalam', 'dan', 'dari',
  'dengan', 'deh', 'dgn', 'di', 'dia', 'dong', 'dulu', 'enggak', 'gak', 'ga', 'gan', 'gitu', 'hal', 'hanya', 'harus', 'ini',
  'itu', 'iya', 'jadi', 'jangan', 'juga', 'kak', 'kalau', 'kalo', 'kami', 'kamu', 'kan', 'karena', 'ke', 'kita', 'kok',
  'lagi', 'lah', 'lain', 'lebih', 'masih', 'mau', 'mereka', 'min', 'mungkin', 'nya', 'oleh', 'pada', 'para', 'pun', 'saja',
  'sama', 'sampai', 'sangat', 'saya', 'sebagai', 'sedang', 'sih', 'semua', 'sendiri', 'seperti', 'sudah', 'supaya', 'tak',
  'tapi', 'telah', 'tentang', 'tersebut', 'tetapi', 'tidak', 'tdk', 'udah', 'untuk', 'utk', 'ya', 'yang', 'yg', 'sdh', 'jg',
  'bgt', 'terima', 'kasih', 'makasih', 'thx', 'sesuai', 'pesanan', 'barang', 'produk', 'seller', 'penjual', 'pengiriman',
];

const MALAY = ['ada', 'dan', 'dengan', 'untuk', 'yang', 'ini', 'itu', 'tak', 'sangat', 'boleh', 'saya', 'kami', 'barang'];

const SPANISH_PORTUGUESE = [
  'de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'o', 'en', 'con', 'para', 'por', 'un', 'una', 'uno', 'que', 'muy',
  'da', 'do', 'das', 'dos', 'com', 'em', 'um', 'uma', 'no', 'na', 'nos', 'nas', 'pra', 'mais',
];

const VIETNAMESE = ['và', 'của', 'cho', 'có', 'là', 'không', 'rất', 'với', 'được', 'này', 'các', 'những', 'một', 'hàng'];

export const STOPWORDS = new Set([...ENGLISH, ...INDONESIAN, ...MALAY, ...SPANISH_PORTUGUESE, ...VIETNAMESE]);
