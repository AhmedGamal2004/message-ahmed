// Browser Classic Script Real-Name Validator (works on file://, http://, and Vercel)
(function (global) {
const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g;
const INVISIBLE_CHARS = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;
const DIGITS_REGEX = /[0-9\u0660-\u0669\u06F0-\u06F9]/;
const ARABIC_CHAR_REGEX = /[\u0621-\u064A]/;
const ENGLISH_CHAR_REGEX = /[a-zA-Z]/;
const ALLOWED_NAME_REGEX = /^[\u0621-\u064Aa-zA-Z\s']+$/;

// Normalize Arabic for accurate comparison against blocklists
function normalizeArabic(text) {
    return text
        .replace(INVISIBLE_CHARS, '')
        .replace(ARABIC_DIACRITICS, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/ؤ/g, 'و')
        .replace(/ئ/g, 'ي')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

function cleanDisplayName(text) {
    if (typeof text !== 'string') return '';
    return text
        .replace(INVISIBLE_CHARS, '')
        .replace(ARABIC_DIACRITICS, '')
        .replace(/\s+/g, ' ')
        .trim();
}

// Multi-word fake / anonymous / troll phrases (normalized)
const BLOCKED_PHRASES = new Set([
    // Anonymous Arabic phrases
    'فاعل خير', 'فاعله خير', 'معجب سري', 'معجبه سريه', 'شخص ما',
    'حد تاني', 'حد يعرفك', 'حد قريب', 'حد بعيد', 'حد بيحبك', 'حد بيكرهك',
    'حد مجهول', 'حد عادي', 'حد من الناس', 'واحد من الناس', 'واحده من الناس',
    'بدون اسم', 'بلا اسم', 'من غير اسم', 'مش مهم', 'مش لازم',
    'مش هقول', 'مش عايز اقول', 'مش عايزه اقول', 'مش عارف', 'مش عارفه',
    'لا اعرف', 'لا اريد', 'اي حد', 'اي حاجه', 'اي اسم', 'اي كلام',
    'ولا حد', 'بني ادم', 'غير معروف', 'غير معروفه', 'مجهول الهويه',
    'مجهوله الهويه', 'صاحب قديم', 'صاحبه قديمه', 'صديق قديم', 'صديق سري',
    'صديق مجهول', 'زميل شغل', 'زميل جامعه', 'زميل دراسه', 'زميل قديم',
    'جار قديم', 'اخويا الصغير', 'اختي الصغيره', 'اللي في بالك', 'انت عارفني',
    'اكيد عارفني', 'مش هتصدق', 'مش هتعرفني', 'خمن مين', 'عرفني بنفسك',
    'اللهو الخفي', 'امير الظلام', 'ملك الظلام', 'اسم سري', 'اسم وهمي',
    'اسم مزيف', 'اسم مستعار', 'اسم حقيقي', 'اسمي الحقيقي', 'الاسم الحقيقي',
    'سلام عليكم', 'صباح الخير', 'مساء الخير', 'مساء النور', 'يا عم', 'يا اسطي',
    'حبيبي يا', 'شخص سري', 'انسان عادي', 'واحد صاحبي', 'واحده صاحبتي',
    'حد قديم', 'حد جديد', 'لا يوجد', 'ما اعرف', 'معرفش حد',

    // Egyptian meme / fictional / troll phrases
    'ابو تريكه', 'ابو الهول', 'تامر حسني', 'عمرو دياب', 'علي بابا',
    'سنو وايت', 'سبونج بوب', 'توم وجيري', 'ميكي ماوس', 'سعد الصغير',
    'حسن شاكوش', 'حمو بيكا', 'مروان بابلو', 'مروان موسي',
    'عادل امام', 'محمد رمضان', 'ام كلثوم', 'عبد الحليم',
    'مستر اكس', 'سيد ابوحفيظه', 'حماده بالجنزبيل', 'الواد حنكش',
    'اللمبي الكبير', 'بات مان', 'سوبر مان', 'سبايدر مان', 'ايرون مان',

    // Anonymous / fake English phrases
    'john doe', 'jane doe', 'no name', 'not telling', 'secret admirer',
    'fake name', 'your friend', 'best friend', 'who cares', 'just me',
    'some guy', 'some girl', 'some body', 'any body', 'dont know',
    'i dont know', 'mr nobody', 'my name', 'your name', 'first name',
    'last name', 'full name', 'real name', 'user name', 'test user',
    'admin user', 'demo user', 'spider man', 'bat man', 'super man',
    'iron man', 'lionel messi', 'cristiano ronaldo', 'sponge bob',
    'mickey mouse', 'guess who', 'unknown user', 'anon user', 'anonymous user',
    'not real', 'just someone', 'old friend', 'good friend', 'close friend',
    'abc def', 'xyz abc', 'bla bla', 'blah blah', 'ha ha', 'he he', 'ho ho'
]);

// Single-word clearly fake / anonymous / placeholder / troll words (normalized)
// Carefully audited to AVOID colliding with real Egyptian names (e.g. ملك، نور، هنا، آية، صباح، الشيخ، صلاح، فرح، الخير، النور، سلام)
const BLOCKED_WORDS_AR = new Set([
    // Anonymous / placeholders
    'مجهول', 'مجهوله', 'المجهول', 'المجهوله', 'فاعل', 'فاعله',
    'معجب', 'معجبه', 'سريه', 'سرا', 'خفي', 'خفيه', 'مخفي', 'مخفيه',
    'شخص', 'شخصيه', 'انسان', 'انسانه', 'محدش', 'مفيش', 'حد', 'واحد', 'واحده',
    'فلان', 'فلانه', 'علان', 'فولان', 'تست', 'تيست', 'تجربه', 'تجريبي',
    'اختبار', 'فحص', 'موقت', 'مؤقت', 'وهمي', 'وهميه', 'مزيف', 'مزيفه',
    'كذاب', 'كداب', 'كذابه', 'كدابه', 'هزار', 'ضحك', 'لعب',
    'اسم', 'الاسم', 'اسمي', 'اسمك', 'اسمه', 'اسمها',
    'زائر', 'زائره', 'ضيف', 'ضيفه', 'مستخدم', 'مشترك', 'ادمن', 'الادمن',
    'مجهولين', 'وهميين', 'مش', 'محد', 'احدهم',

    // Pronouns / question words / filler
    'انا', 'انت', 'انتي', 'هو', 'هي', 'هم', 'هن', 'نحن', 'احنا', 'انتو', 'انتم',
    'ليه', 'مين', 'فين', 'ازاي', 'امتي', 'كام', 'الكل', 'الناس', 'الدنيا', 'العالم',
    'هناك', 'كلام', 'حاجه', 'حاجات', 'خلاص', 'عادي', 'ممكن', 'اكيد',
    'لا', 'نعم', 'ايوه', 'بص', 'اسمع', 'خمن', 'قول', 'اكتب', 'بلاش',
    'سيبني', 'سيبك', 'فاكك', 'طنش', 'معلش', 'كده', 'وبس',
    'باي', 'هاي', 'هلو', 'الو', 'مساء', 'اصلا', 'بجد', 'والله',
    'تمام', 'اوكي', 'اوك', 'ماشي', 'طيب', 'حاضر', 'فوق', 'تحت', 'يمين', 'شمال',
    'حقيقي', 'واقعي',

    // Relationship labels instead of name
    'صاحبك', 'صاحبتك', 'صديقك', 'صديقتك', 'زميلك', 'زميلتك',
    'اخوك', 'اختك', 'جارك', 'جارتك', 'قريبك', 'قريبتك',
    'حبيبك', 'حبيبتك', 'عدوك', 'عدوتك', 'عمو', 'خالو', 'طنط', 'ابله',

    // Titles / nicknames / insults
    'البرنس', 'برنس', 'برنسيس', 'برنسيسه', 'الشبح', 'شبح',
    'الاسطوره', 'اسطوره', 'الكينج', 'كينج', 'الزعيم', 'زعيم',
    'النجم', 'السلطان', 'الامبراطور', 'الحكومه', 'الشرطه', 'النيابه', 'المباحث',
    'ابليس', 'الشيطان', 'جهنم', 'مجنون', 'مجنونه', 'عبيط', 'عبيطه',
    'اهبل', 'هبله', 'غبي', 'غبيه', 'تعبان', 'زعلان', 'مبسوط', 'فرحان',
    'زهقان', 'قرفان', 'خنقان', 'تافه', 'تافهه', 'فاضي', 'فاضيه', 'هبل', 'جنان',
    'باشا', 'بيه', 'افندم', 'هانم', 'كابتن', 'دكتور', 'بشمهندس', 'اسطي',
    'موزه', 'شاب', 'بنت', 'ولد', 'راجل', 'ست', 'بشري', 'كائن', 'فضائي',
    'فنان', 'فاجر', 'جامد', 'قشطه', 'حبيبي', 'روحي', 'قلبي', 'عمري', 'حياتي',

    // Fictional / celebrities / apps / games
    'باتمان', 'سوبرمان', 'سبايدرمان', 'الجوكر', 'جوكر', 'ناروتو', 'لوفي',
    'غوكو', 'جوكو', 'كونان', 'بيكاتشو', 'ميسي', 'رونالدو', 'نيمار', 'مبابي',
    'بنزيما', 'هالاند', 'بيلينجهام', 'حزلئوم', 'اللمبي',
    'هكر', 'هاكر', 'هكرز', 'مقلب', 'بوت', 'روبوت',
    'جوجل', 'فيسبوك', 'انستا', 'انستجرام', 'تيكتوك', 'واتساب', 'تويتر',
    'سناب', 'تليجرام', 'يوتيوب', 'ببجي', 'فريفاير', 'كراش',
    'اكس', 'واي', 'زد',

    // Joke / nickname / food / animal words
    'سوسو', 'لولو', 'توتو', 'ميمي', 'كوكو', 'بيبو', 'زيزو', 'ديدي', 'فوفو', 'نونو', 'بوبو', 'سيسو',
    'بلبل', 'كتكوت', 'بسبوسه', 'كنافه', 'بطاطا', 'بطاطس', 'مقليه', 'بطيخ', 'طماطم', 'خيار', 'بصل', 'ثوم',
    'فلفل', 'ملوخيه', 'محشي', 'كشري', 'فلافل', 'طعميه', 'شاورما', 'بيتزا', 'برجر',
    'مكرونه', 'فراخ', 'بطه', 'وزه', 'فرخه', 'قطه', 'كلب', 'حمار', 'قرد', 'خروف',
    'معزه', 'بقره', 'جاموسه', 'عجل', 'تيس', 'تمساح', 'دب', 'نمر', 'فيل', 'زرافه',
    'ثعلب', 'ارنب', 'سنجاب', 'سحليه', 'ضفدع', 'سمكه', 'صرصار', 'نمله', 'دبانه',
    'بعوضه', 'حشره', 'جحش', 'بغل', 'كلاب', 'حواوشي', 'ممبار', 'كبده', 'سجق',
    'شيبسي', 'بيبسي', 'كوكاكولا', 'نسكافيه', 'كابتشينو', 'شوكولاته', 'تورته', 'جاتوه', 'فشار', 'جبنه', 'زبادي'
]);

const BLOCKED_WORDS_EN = new Set([
    'unknown', 'anon', 'anonymous', 'secret', 'hidden', 'nobody', 'someone', 'somebody',
    'anybody', 'anyone', 'person', 'human', 'user', 'guest', 'visitor', 'admin',
    'administrator', 'mod', 'moderator', 'owner', 'root', 'test', 'testing', 'tester',
    'demo', 'sample', 'example', 'fake', 'phony', 'none', 'null', 'undefined', 'nan',
    'name', 'firstname', 'lastname', 'fullname', 'surname', 'username', 'nickname', 'alias',
    'friend', 'bestie', 'bro', 'brother', 'sis', 'sister', 'boy', 'girl', 'man', 'woman',
    'guy', 'dude', 'buddy', 'mate', 'me', 'myself', 'you', 'your', 'yours', 'him', 'her',
    'they', 'them', 'who', 'what', 'why', 'when', 'where', 'how', 'idk', 'lol', 'lmao',
    'rofl', 'haha', 'hehe', 'hoho', 'hihi', 'xd', 'omg', 'wtf', 'brb', 'abc', 'abcd',
    'abcde', 'abcdef', 'xyz', 'qwerty', 'asdf', 'asdfg', 'asdfgh', 'zxcv', 'zxcvb',
    'qaz', 'wsx', 'edc', 'blah', 'bleh', 'foo', 'bar', 'baz', 'spam', 'bot', 'robot',
    'hacker', 'hack', 'prank', 'joke', 'joker', 'troll', 'ghost', 'shadow', 'phantom',
    'ninja', 'batman', 'superman', 'spiderman', 'ironman', 'thor', 'hulk', 'naruto',
    'sasuke', 'luffy', 'goku', 'vegeta', 'messi', 'ronaldo', 'neymar', 'mbappe',
    'benzema', 'haaland', 'king', 'queen', 'prince', 'princess', 'boss', 'chief',
    'captain', 'legend', 'star', 'hero', 'villain', 'devil', 'satan', 'god', 'lord',
    'master', 'doctor', 'engineer', 'sir', 'miss', 'mrs', 'mr', 'ms', 'dr', 'eng', 'prof',
    'noname', 'noone', 'nothing', 'anything', 'something', 'whatever', 'whoever',
    'nevermind', 'secretive', 'mystery', 'mysterious', 'admirer', 'crush', 'lover',
    'hater', 'enemy', 'stranger', 'random', 'hello', 'hey', 'hi', 'bye', 'yo', 'ok',
    'okay', 'yes', 'no', 'nope', 'yep', 'yeah', 'nah', 'maybe', 'sorry', 'please',
    'thanks', 'thank', 'cool', 'nice', 'good', 'bad', 'love', 'hate', 'sad', 'happy',
    'angry', 'bored', 'tired', 'crazy', 'mad', 'stupid', 'idiot', 'dumb', 'fool',
    'funny', 'cute', 'sexy', 'hot', 'google', 'facebook', 'instagram', 'insta', 'tiktok',
    'twitter', 'snapchat', 'whatsapp', 'youtube', 'telegram', 'pubg', 'fortnite',
    'minecraft', 'fifa', 'gta', 'apple', 'samsung', 'iphone', 'android'
]);

const KEYBOARD_MASH_EN = [
    'qwerty', 'werty', 'ertyu', 'rtyui', 'tyuio', 'yuiop',
    'asdfg', 'sdfgh', 'dfghj', 'fghjk', 'ghjkl',
    'zxcvb', 'xcvbn', 'cvbnm', 'qazws', 'wsxed', 'edcrf',
    'qwe', 'asd', 'zxc', 'iop', 'jkl', 'vbn', 'bnm', 'fgh',
    'dfg', 'ghj', 'hjk', 'cvb', 'xcv', 'plm', 'okn', 'qaz', 'wsx'
];

const KEYBOARD_MASH_AR = [
    'ضصث', 'صثق', 'ثقف', 'قفغ', 'فغع', 'غعه', 'عهخ', 'هخح', 'خحج', 'حجد',
    'شسي', 'سيب', 'يبل', 'اتن', 'تنم', 'نمك', 'مكط',
    'ئءؤ', 'ءؤر', 'حخع', 'غقث', 'ضظذ', 'ذطث'
];

const IMPOSSIBLE_AR_PAIRS = [
    'ظظ', 'ضض', 'ذذ', 'ثث', 'غغ', 'خق', 'ضظ', 'غظ', 'قث', 'ظض',
    'ظث', 'ذث', 'ثذ', 'طظ', 'ظط', 'ضث', 'ثض', 'ذض', 'ضذ', 'خغ',
    'غخ', 'جح', 'حخ', 'خج', 'ءء', 'ؤؤ', 'ئئ'
];

const COMPOUND_PREFIXES_AR = new Set(['عبد', 'ابو', 'ابي', 'بن', 'ابن']);
const RARE_AR_CONSONANTS = new Set(['ض', 'ظ', 'ذ', 'ث', 'غ', 'خ', 'ق', 'ط', 'ص']);

function hasRepeatedPattern(word) {
    // 3+ identical consecutive characters (e.g. محمددد, aaa)
    if (/(.)\1{2,}/.test(word)) return true;

    // 2-char repeated pair (e.g. abab, توتو, هيهي)
    if (/^(.{1,3})\1+$/.test(word)) return true;

    // Repeated 2-char chunk inside longer word (e.g. asdasd, hfhfhf)
    if (word.length >= 6 && /(.{2,3})\1{1,}/.test(word)) return true;

    return false;
}

function isGibberishWord(word, isArabic) {
    const clean = word.replace(/'/g, '');
    if (clean.length < 2) return true;

    // All identical chars (e.g. aa, مم, هه)
    const uniqueChars = new Set(clean);
    if (uniqueChars.size === 1) return true;

    // Too few unique characters for longer word
    if (clean.length >= 5 && uniqueChars.size <= 2) return true;

    // Repeated patterns / mashing
    if (hasRepeatedPattern(clean)) return true;

    if (isArabic) {
        for (const seq of KEYBOARD_MASH_AR) {
            if (clean.includes(seq)) return true;
        }
        for (const pair of IMPOSSIBLE_AR_PAIRS) {
            if (clean.includes(pair)) return true;
        }
        // 3 consecutive rare Arabic consonants (e.g. ضظغ, قثخ)
        let rareRun = 0;
        for (const ch of clean) {
            if (RARE_AR_CONSONANTS.has(ch)) {
                rareRun++;
                if (rareRun >= 3) return true;
            } else {
                rareRun = 0;
            }
        }
        // 2-letter Arabic words: reject obvious nonsense pairs like هه/خق/ضظ/قف/غع etc.
        if (clean.length === 2) {
            const allowedShortAr = new Set([
                'مي', 'طه', 'ري', 'نا', 'ها', 'نو', 'سا', 'لا', 'ما'
            ]);
            // Actually reject only pairs where BOTH letters are rare consonants or obviously unpronounceable
            if (RARE_AR_CONSONANTS.has(clean[0]) && RARE_AR_CONSONANTS.has(clean[1]) && !allowedShortAr.has(clean)) {
                return true;
            }
        }
    } else {
        // Must contain at least one vowel (y included for names like Ramy/Hany/Samy)
        if (!/[aeiouy]/.test(clean)) return true;

        // 5+ consecutive consonants (excluding y treated as vowel above)
        if (/[^aeiouy]{5,}/.test(clean)) return true;

        for (const seq of KEYBOARD_MASH_EN) {
            if (clean.includes(seq)) return true;
        }
    }

    return false;
}

/**
 * Validates whether the provided string looks like a real full name (Arabic or English).
 * Returns { valid: boolean, normalizedName: string, reason: string }
 */
function validateRealName(rawName) {
    if (typeof rawName !== 'string') {
        return { valid: false, normalizedName: '', reason: 'من فضلك اكتب اسمك الحقيقي الأول.' };
    }

    const display = cleanDisplayName(rawName);
    if (!display) {
        return { valid: false, normalizedName: '', reason: 'من فضلك اكتب اسمك الحقيقي عشان تقدر تبعت رسالتك.' };
    }

    if (DIGITS_REGEX.test(display)) {
        return { valid: false, normalizedName: '', reason: 'الاسم الحقيقي مينفعش يكون فيه أرقام. اكتب اسمك بالحروف بس.' };
    }

    if (!ALLOWED_NAME_REGEX.test(display)) {
        return { valid: false, normalizedName: '', reason: 'الاسم الحقيقي مينفعش يكون فيه رموز أو إيموجي. اكتب اسمك بالحروف بس.' };
    }

    if (display.length < 5) {
        return { valid: false, normalizedName: '', reason: 'الاسم قصير جداً. من فضلك اكتب اسمك الحقيقي ثنائي (مثال: محمد أحمد).' };
    }

    if (display.length > 50) {
        return { valid: false, normalizedName: '', reason: 'الاسم طويل جداً. من فضلك اكتب اسمك الحقيقي بشكل مختصر.' };
    }

    const hasAr = ARABIC_CHAR_REGEX.test(display);
    const hasEn = ENGLISH_CHAR_REGEX.test(display);

    if (hasAr && hasEn) {
        return { valid: false, normalizedName: '', reason: 'من فضلك اكتب اسمك الحقيقي بلغة واحدة بس (عربي أو إنجليزي).' };
    }

    if (!hasAr && !hasEn) {
        return { valid: false, normalizedName: '', reason: 'من فضلك اكتب اسمك الحقيقي بالحروف.' };
    }

    const normalized = normalizeArabic(display);
    const words = normalized.split(' ').filter(Boolean);
    const rawWords = display.split(' ').filter(Boolean);

    if (words.length < 2) {
        return {
            valid: false,
            normalizedName: '',
            reason: 'من فضلك اكتب اسمك الحقيقي ثنائي على الأقل (الاسم الأول + اسم الأب/العائلة)، مثال: أحمد جمال.'
        };
    }

    if (words.length > 5) {
        return {
            valid: false,
            normalizedName: '',
            reason: 'من فضلك اكتب اسمك الحقيقي فقط (من كلمتين لـ 5 كلمات).'
        };
    }

    // Check full phrase and all contiguous 2-word / 3-word pairs against blocked phrases
    if (BLOCKED_PHRASES.has(normalized)) {
        return {
            valid: false,
            normalizedName: '',
            reason: 'الاسم ده مش اسم حقيقي! من فضلك اكتب اسمك الحقيقي.'
        };
    }
    for (let i = 0; i < words.length; i++) {
        for (let len = 2; len <= 3 && i + len <= words.length; len++) {
            const sub = words.slice(i, i + len).join(' ');
            if (BLOCKED_PHRASES.has(sub)) {
                return {
                    valid: false,
                    normalizedName: '',
                    reason: 'الاسم ده مش اسم حقيقي! من فضلك اكتب اسمك الحقيقي.'
                };
            }
        }
    }

    // If only 2 words and starts with compound prefix like "عبد الرحمن" or "ابو بكر", ask for last name too
    if (hasAr && words.length === 2 && COMPOUND_PREFIXES_AR.has(words[0])) {
        return {
            valid: false,
            normalizedName: '',
            reason: 'من فضلك كمّل اسمك الحقيقي واكتب اسم الأب أو العائلة (مثال: عبد الرحمن أحمد).'
        };
    }

    // Cannot end with incomplete prefix like "محمد عبد" or "أحمد أبو"
    if (hasAr && COMPOUND_PREFIXES_AR.has(words[words.length - 1])) {
        return {
            valid: false,
            normalizedName: '',
            reason: 'الاسم شكله غير مكتمل. من فضلك اكتب اسمك الحقيقي كامل.'
        };
    }

    // Reject 3+ identical words (e.g. أحمد أحمد أحمد)
    if (words.length >= 3 && new Set(words).size === 1) {
        return {
            valid: false,
            normalizedName: '',
            reason: 'الاسم مكرر ومش واضح إنه حقيقي. من فضلك اكتب اسمك الحقيقي.'
        };
    }

    // Validate each individual word
    for (let i = 0; i < words.length; i++) {
        const w = words[i];
        const rawW = rawWords[i];

        if (w.length < 2) {
            return {
                valid: false,
                normalizedName: '',
                reason: 'كل جزء في اسمك لازم يكون حرفين على الأقل (مش حرف واحد أو اختصار).'
            };
        }

        if (w.length > 18) {
            return {
                valid: false,
                normalizedName: '',
                reason: 'الاسم ده مش طبيعي. من فضلك اكتب اسمك الحقيقي.'
            };
        }

        // Apostrophe sanity for English names (only allow single internal apostrophe like O'Connor)
        if (!hasAr && (rawW.startsWith("'") || rawW.endsWith("'") || (rawW.match(/'/g) || []).length > 1)) {
            return {
                valid: false,
                normalizedName: '',
                reason: 'الاسم الحقيقي مينفعش يكون فيه رموز. اكتب اسمك بشكل طبيعي.'
            };
        }

        // Skip compound prefix word when checking Arabic blocked single words (already handled above)
        const isCompoundPrefix = hasAr && COMPOUND_PREFIXES_AR.has(w) && i < words.length - 1;

        if (!isCompoundPrefix) {
            if (hasAr && BLOCKED_WORDS_AR.has(w)) {
                return {
                    valid: false,
                    normalizedName: '',
                    reason: 'الاسم ده مش حقيقي أو لقب مستعار. من فضلك اكتب اسمك الحقيقي.'
                };
            }
            if (!hasAr && BLOCKED_WORDS_EN.has(w)) {
                return {
                    valid: false,
                    normalizedName: '',
                    reason: 'This doesn\'t look like a real name. من فضلك اكتب اسمك الحقيقي.'
                };
            }
            if (isGibberishWord(w, hasAr)) {
                return {
                    valid: false,
                    normalizedName: '',
                    reason: 'الاسم ده شكله حروف عشوائية مش اسم حقيقي. من فضلك اكتب اسمك الحقيقي.'
                };
            }
        }
    }

    return {
        valid: true,
        normalizedName: display,
        reason: ''
    };
}

global.NameValidator = {
    validateRealName,
    normalizeArabic,
    cleanDisplayName
};
})(typeof window !== 'undefined' ? window : globalThis);
