# -*- coding: utf-8 -*-
# 主線「真假快打」的卡片產生器。用法：python scripts/cards-seed.py
# 每張卡一列：(id, 區域, 種類, 管道, 來源案件 id 或 None, 中文三欄, 英文三欄)；三欄是 寄件人、內容、為什麼。
# - scam 卡：改寫自同區已查證案件的破綻，caseId 指向那個案件（來源、國家、類型、心理技巧都看該案件）。
# - safe 卡：自編的日常訊息，不是真實案例。只用「沒要錢、沒催你、沒叫你點連結、沒叫你保密」的內容。
# 內容安全規則同題庫：去識別、短、不寫可照抄的完整話術。
import io, json

NA, EU, JP = 'north-america', 'europe', 'japan'
S, OK = 'scam', 'safe'
C = [
 # ---- 第一區：假技術支援 ----
 ('na-s01', NA, S, 'popup', 'na-01-popup', ('螢幕跳出視窗', '警告！你的電腦中毒了！馬上打這支電話！', '真的電腦警告不會叫你打電話。'),
  ('Pop-up on screen', 'WARNING! Your computer has a virus! Call this number now!', 'A real computer warning never tells you to phone a number.')),
 ('na-s02', NA, S, 'popup', 'na-01-popup', ('螢幕跳出視窗', '不要關機！關掉視窗，資料會全部不見！', '嚇你、不讓你關掉，就是詐騙。直接關掉沒事。'),
  ('Pop-up on screen', 'Do NOT switch off! Close this window and you lose everything!', 'Scaring you into keeping it open is the trick. Closing it is safe.')),
 ('na-s03', NA, S, 'popup', 'na-01-popup', ('螢幕跳出視窗', '你的電腦有 5 個病毒！按這裡馬上掃描。', '網頁不會知道你的電腦有沒有病毒。'),
  ('Pop-up on screen', 'Your computer has 5 viruses! Click here to scan now.', 'A web page cannot know whether your computer has a virus.')),
 ('na-s04', NA, S, 'call', 'na-02-cold-call', ('不認識的號碼', '我是某大廠的工程師。你的電腦一直傳錯誤給我們。', '大公司不會主動打電話說你的電腦壞了。'),
  ('Unknown number', 'I am an engineer from Big Tech Company. Your computer keeps sending us errors.', 'Big companies do not phone you out of the blue about your computer.')),
 ('na-s05', NA, S, 'call', 'na-02-cold-call', ('不認識的號碼', '請讓我連進你的電腦，我幫你修。', '不要讓不認識的人操作你的電腦。'),
  ('Unknown number', 'Let me connect to your computer and I will fix it for you.', 'Never let a stranger control your computer.')),
 ('na-s06', NA, S, 'email', 'na-03-renewal-email', ('「客服中心」', '你的防毒已自動續約，已扣款。要取消請馬上來電。', '沒買過卻說扣了錢，是要騙你打電話。'),
  ('"Service Centre"', 'Your antivirus was renewed and you have been charged. Call now to cancel.', 'A charge for something you never bought is bait to make you call.')),
 ('na-s07', NA, S, 'email', 'na-03-renewal-email', ('「訂單通知」', '訂單成立。如果不是你訂的，請在 24 小時內來電。', '催你趕快打電話，是詐騙信的老招。'),
  ('"Order notice"', 'Order confirmed. If this was not you, call within 24 hours.', 'Rushing you to phone them is an old scam-email trick.')),
 ('na-s08', NA, S, 'call', 'na-04-refund-giftcard', ('「退款部門」', '我們退款退太多了，請把多的錢還給我們。', '「退太多」是演的。真的退錯，不用你自己還。'),
  ('"Refund team"', 'We refunded you too much. Please send the extra back to us.', 'The "too much" is an act. A real mistake is not fixed by you sending money.')),
 ('na-s09', NA, S, 'call', 'na-04-refund-giftcard', ('「退款部門」', '請去便利商店買禮物卡，把卡號唸給我。', '叫你買禮物卡、唸卡號的，一定是詐騙。'),
  ('"Refund team"', 'Go to a shop, buy gift cards and read me the numbers.', 'Anyone who asks for gift card numbers is a scammer.')),
 ('na-s10', NA, S, 'call', 'na-04-refund-giftcard', ('「退款部門」', '這件事不要告訴店員，他們不懂。', '叫你保密，是怕別人提醒你。'),
  ('"Refund team"', 'Do not tell the shop staff about this. They would not understand.', 'They want it secret because someone might warn you.')),
 ('na-s11', NA, S, 'call', 'na-04-refund-giftcard', ('「維修中心」', '修理費只能用禮物卡付，今天付有打折。', '正常的公司不收禮物卡。'),
  ('"Repair centre"', 'The repair fee can only be paid in gift cards. Pay today for a discount.', 'No real company takes payment in gift cards.')),
 ('na-s12', NA, S, 'call', 'na-05-floor-boss', ('「主任」', '我是主任。你不配合，電腦今天就會被鎖起來。', '換一個頭銜更大的人來嚇你，還是詐騙。'),
  ('"Supervisor"', 'I am the supervisor. If you do not cooperate, your computer gets locked today.', 'A bigger job title and a threat is still the same scam.')),
 ('na-k01', NA, OK, 'sms', None, ('女兒', '媽，我今天加班，晚餐不用等我。', '沒要錢、沒催你、也沒叫你點東西。'),
  ('Daughter', 'Mum, I am working late. Do not wait for me at dinner.', 'No money, no rush, nothing to click.')),
 ('na-k02', NA, OK, 'popup', None, ('電腦的設定', '更新好了。下次開機會自動完成。', '沒叫你打電話，也沒叫你付錢。'),
  ('Computer settings', 'Update ready. It will finish the next time you start up.', 'It does not ask you to call anyone or pay anything.')),
 ('na-k03', NA, OK, 'email', None, ('圖書館', '你借的書下週一到期，記得來還。', '只是提醒。書是你自己借的。'),
  ('Library', 'Your books are due next Monday. Please bring them back.', 'Just a reminder, about books you borrowed yourself.')),
 ('na-k04', NA, OK, 'sms', None, ('牙醫診所', '提醒您：明天下午三點看牙。', '你本來就有約，它也沒要你做別的事。'),
  ('Dentist', 'Reminder: your appointment is tomorrow at three.', 'You already had the appointment and it asks for nothing else.')),
 ('na-k05', NA, OK, 'call', None, ('鄰居', '你的傘忘在我家了，有空來拿。', '沒要錢，也不急。'),
  ('Neighbour', 'You left your umbrella at my place. Pick it up any time.', 'No money and no hurry.')),
 ('na-k06', NA, OK, 'email', None, ('你送修的電器行', '你送修的電腦修好了，請帶收據來店裡拿。', '是你自己送修的，而且是你去店裡。'),
  ('The repair shop you used', 'Your computer is fixed. Bring your receipt to the shop to collect it.', 'You took it there yourself, and you go to the shop.')),
 ('na-k07', NA, OK, 'sms', None, ('兒子', '爸，我到家了。', '只是報平安。'),
  ('Son', 'Dad, I am home safe.', 'Just letting you know he is safe.')),
 ('na-k08', NA, OK, 'popup', None, ('電腦的設定', '電池快沒電了，請接上充電器。', '沒有電話號碼，也沒有連結。'),
  ('Computer settings', 'Battery low. Please plug in the charger.', 'No phone number and no link.')),
 # ---- 第二區：假包裹 ----
 ('eu-s01', EU, S, 'sms', 'eu-01-missed-parcel', ('「某快遞」', '你的包裹送不到，請點連結重新安排。', '簡訊叫你點連結，先不要點。'),
  ('"Parcel Company"', 'We could not deliver your parcel. Tap the link to rebook.', 'A text that wants you to tap a link: do not tap.')),
 ('eu-s02', EU, S, 'sms', 'eu-01-missed-parcel', ('「某快遞」', '包裹要補一點運費，才能再送一次。', '補小錢是餌，他要的是你的卡號。'),
  ('"Parcel Company"', 'A small extra fee is needed before we deliver again.', 'The small fee is bait. They want your card number.')),
 ('eu-s03', EU, S, 'sms', 'eu-01-missed-parcel', ('「某快遞」', '今天不處理，包裹就退回。', '催你今天就做，是不讓你想。'),
  ('"Parcel Company"', 'Act today or your parcel goes back.', 'The rush is there to stop you thinking.')),
 ('eu-s04', EU, S, 'sms', 'eu-01-missed-parcel', ('「某快遞」', '最後通知：包裹資料不完整，請點這裡補。', '「最後通知」是嚇你的。先不要點。'),
  ('"Parcel Company"', 'Final notice: your parcel details are incomplete. Tap here to fix.', '"Final notice" is there to scare you. Do not tap.')),
 ('eu-s05', EU, S, 'popup', 'eu-02-fake-page', ('簡訊點進去的網頁', '請輸入卡號和卡片背面的三個數字。', '不要在簡訊點進去的網頁打卡號。'),
  ('Page opened from a text', 'Enter your card number and the three digits on the back.', 'Never type card details into a page you reached from a text.')),
 ('eu-s06', EU, S, 'popup', 'eu-02-fake-page', ('簡訊點進去的網頁', '請輸入生日、地址和銀行密碼來確認身分。', '送包裹不需要你的銀行密碼。'),
  ('Page opened from a text', 'Enter your birthday, address and bank password to confirm who you are.', 'Nobody needs your bank password to deliver a parcel.')),
 ('eu-s07', EU, S, 'email', 'eu-03-held-email', ('「包裹中心」', '你的包裹被扣住了，付保管費就放行。', '沒訂東西卻說有包裹，別理它。'),
  ('"Parcel centre"', 'Your parcel is being held. Pay the storage fee to release it.', 'You ordered nothing, yet there is a parcel? Ignore it.')),
 ('eu-s08', EU, S, 'email', 'eu-03-held-email', ('「包裹中心」', '親愛的客戶，請打開附件看包裹單。', '不叫你的名字、要你開附件，很可疑。'),
  ('"Parcel centre"', 'Dear customer, please open the attachment to see your parcel slip.', 'No name and an attachment to open: very fishy.')),
 ('eu-s09', EU, S, 'call', 'eu-04-safe-account', ('「銀行」', '你的帳戶被盜了，快把錢轉到安全帳戶。', '銀行不會叫你把錢轉到別的帳戶。'),
  ('"The bank"', 'Your account has been broken into. Move your money to a safe account now.', 'A bank never tells you to move money to another account.')),
 ('eu-s10', EU, S, 'call', 'eu-04-safe-account', ('「銀行」', '不要掛電話，也不要跟行員說。', '不讓你掛電話、不讓你問人，就是詐騙。'),
  ('"The bank"', 'Stay on the line and do not tell the bank staff.', 'Not letting you hang up or ask anyone is a scam sign.')),
 ('eu-s11', EU, S, 'call', 'eu-04-safe-account', ('「銀行」', '你剛剛在網頁填了卡號吧？我們來幫你處理。', '他知道你填過資料，不代表他是銀行。'),
  ('"The bank"', 'You just typed your card number into a web page, yes? We will sort it out.', 'Knowing what you typed does not make him the bank.')),
 ('eu-s12', EU, S, 'call', 'eu-05-phone-room', ('「組長」', '我是組長。再不配合，包裹和錢都拿不回來。', '換一個頭銜更大的人來嚇你，還是同一招。'),
  ('"Team leader"', 'I am the team leader. Cooperate or you lose the parcel and the money.', 'A bigger title and a threat is the same trick again.')),
 ('eu-k01', EU, OK, 'sms', None, ('你訂書的書店', '你訂的書到了，可以來店裡拿。', '是你訂的，而且是去店裡拿，沒有連結。'),
  ('The bookshop you ordered from', 'Your book has arrived. You can collect it in the shop.', 'You ordered it, you collect it in person, and there is no link.')),
 ('eu-k02', EU, OK, 'call', None, ('大樓管理員', '你有一個包裹在管理室，下班來拿。', '沒要錢，也沒要你的資料。'),
  ('Building caretaker', 'There is a parcel for you at the front desk. Pick it up after work.', 'No money and no personal details asked for.')),
 ('eu-k03', EU, OK, 'sms', None, ('女兒', '我寄了一箱橘子給你，後天會到。', '家人先告訴你有包裹，不用你做任何事。'),
  ('Daughter', 'I posted you a box of oranges. It should arrive in two days.', 'Family telling you a parcel is coming, with nothing for you to do.')),
 ('eu-k04', EU, OK, 'email', None, ('你買鞋的鞋店', '謝謝你來買鞋。這是你的收據。', '只是收據，沒要你做什麼。'),
  ('The shoe shop you visited', 'Thank you for buying shoes with us. Here is your receipt.', 'Only a receipt. It asks you to do nothing.')),
 ('eu-k05', EU, OK, 'sms', None, ('朋友', '生日禮物收到了，謝謝你！', '只是道謝。'),
  ('Friend', 'The birthday present arrived. Thank you!', 'Just a thank-you.')),
 ('eu-k06', EU, OK, 'sms', None, ('藥局', '你的藥準備好了，可以來拿。', '是你自己去拿，沒有連結。'),
  ('Pharmacy', 'Your medicine is ready to collect.', 'You go and collect it yourself. No link.')),
 ('eu-k07', EU, OK, 'email', None, ('社區管理處', '下週三上午停水，請先儲水。', '只是通知，沒要錢。'),
  ('Residents\' office', 'The water will be off next Wednesday morning. Please store some.', 'Only a notice. No money involved.')),
 ('eu-k08', EU, OK, 'sms', None, ('兒子', '媽，包裹我幫你拿上樓了。', '沒要你做任何事。'),
  ('Son', 'Mum, I carried your parcel upstairs.', 'Nothing for you to do.')),
 # ---- 第三區：假孫子電話 ----
 ('jp-s01', JP, S, 'call', 'jp-01-its-me', ('不認識的號碼', '喂，阿嬤？是我啦，是我。', '不說名字，是在等你自己說出來。'),
  ('Unknown number', 'Hello, Grandma? It\'s me. It\'s me.', 'No name: he is waiting for you to say it for him.')),
 ('jp-s02', JP, S, 'call', 'jp-01-its-me', ('不認識的號碼', '是我啦。我感冒了，所以聲音不一樣。', '聲音不像就先說感冒，是老招。'),
  ('Unknown number', 'It\'s me. I have a cold, so my voice sounds different.', 'Blaming a cold for the wrong voice is an old trick.')),
 ('jp-s03', JP, S, 'call', 'jp-01-its-me', ('不認識的號碼', '我換新號碼了，舊的不要再打。', '叫你不要打舊號碼，是怕你找到真的孫子。'),
  ('Unknown number', 'I have a new number. Don\'t call the old one any more.', 'He fears the old number, because it reaches your real grandson.')),
 ('jp-s04', JP, S, 'call', 'jp-02-lost-bag', ('「孫子的新號碼」', '我把公司的錢弄丟了，今天一定要補上。', '出事了、今天就要錢：先掛掉，問家人。'),
  ('"Grandson\'s new number"', 'I lost the company\'s money. I must pay it back today.', 'Trouble plus money needed today: hang up and ask your family.')),
 ('jp-s05', JP, S, 'call', 'jp-02-lost-bag', ('「孫子的新號碼」', '不要跟爸媽說，他們會罵我。', '叫你不要跟家人說，就是詐騙。'),
  ('"Grandson\'s new number"', 'Don\'t tell Mum and Dad. They\'ll be cross.', '"Don\'t tell the family" is a scam sign.')),
 ('jp-s06', JP, S, 'call', 'jp-02-lost-bag', ('「孫子的新號碼」', '阿嬤，妳家裡現在有多少現金？', '真的孫子不會問這個。'),
  ('"Grandson\'s new number"', 'Grandma, how much cash do you have at home right now?', 'A real grandson would never ask that.')),
 ('jp-s07', JP, S, 'call', 'jp-03-colleague', ('「孫子的新號碼」', '我走不開，我同事會去找妳拿錢。', '不要把錢交給沒見過的人。'),
  ('"Grandson\'s new number"', 'I can\'t get away. My colleague will come to collect the money.', 'Never hand money to someone you have never met.')),
 ('jp-s08', JP, S, 'call', 'jp-03-colleague', ('「孫子的新號碼」', '錢用信封裝好。不要問他太多。', '不讓你多問，是怕露出馬腳。'),
  ('"Grandson\'s new number"', 'Put the money in an envelope. Don\'t ask him too much.', 'No questions allowed, because questions would give him away.')),
 ('jp-s09', JP, S, 'call', 'jp-04-cash-card', ('「警察局」', '這裡是警察局。我們要幫妳保管提款卡。', '警察不會來拿你的提款卡。'),
  ('"Police station"', 'This is the police. We need to look after your bank card.', 'The police never come to take your bank card.')),
 ('jp-s10', JP, S, 'call', 'jp-04-cash-card', ('「警察局」', '請把密碼寫在紙上，交給我們的人。', '密碼誰都不能給。'),
  ('"Police station"', 'Write your secret number on paper and give it to our officer.', 'Never give your secret number to anyone.')),
 ('jp-s11', JP, S, 'call', 'jp-05-collector', ('「孫子的同事」', '他在開會，不能接電話。信封給我就好。', '不讓你打給孫子，是怕穿幫。'),
  ('"Grandson\'s colleague"', 'He\'s in a meeting and can\'t take calls. Just give me the envelope.', 'Stopping you from phoning your grandson keeps the trick alive.')),
 ('jp-s12', JP, S, 'call', 'jp-05-collector', ('「孫子的同事」', '不用收據，也不用簽名，現金給我就好。', '不留紀錄，之後就找不到他。'),
  ('"Grandson\'s colleague"', 'No receipt, no signature. Just hand me the cash.', 'No record means nobody can find him later.')),
 ('jp-k01', JP, OK, 'call', None, ('孫子（存好的號碼）', '阿嬤，我是小明。星期天回去吃飯喔。', '他說了名字，也沒有要錢。'),
  ('Grandson (saved number)', 'Grandma, it\'s Tom. I\'m coming for lunch on Sunday.', 'He gave his name and asked for no money.')),
 ('jp-k02', JP, OK, 'sms', None, ('女兒', '媽，我下班順路買菜，要帶什麼？', '是她要幫你，不是跟你要東西。'),
  ('Daughter', 'Mum, I\'m passing the shops after work. Need anything?', 'She is offering help, not asking for anything.')),
 ('jp-k03', JP, OK, 'call', None, ('活動中心', '星期六有量血壓，有空可以來。', '沒要錢，去不去都可以。'),
  ('Community centre', 'Blood pressure checks this Saturday. Drop in if you like.', 'No money, and it is up to you.')),
 ('jp-k04', JP, OK, 'sms', None, ('孫女', '阿公，我考試考完了！', '只是跟你分享。'),
  ('Granddaughter', 'Grandpa, my exams are over!', 'Just sharing news.')),
 ('jp-k05', JP, OK, 'call', None, ('你常去的診所', '提醒您，明天早上九點回診。', '你本來就有約。'),
  ('Your usual clinic', 'Reminder: your check-up is tomorrow at nine.', 'You already had the appointment.')),
 ('jp-k06', JP, OK, 'sms', None, ('兒子（存好的號碼）', '爸，我換手機殼了，號碼沒換喔。', '號碼沒變，也沒要你做什麼。'),
  ('Son (saved number)', 'Dad, I got a new phone case. Same number as always.', 'Same number, and nothing for you to do.')),
 ('jp-k07', JP, OK, 'call', None, ('鄰居', '你家門口的燈沒關，提醒你一下。', '只是好心提醒。'),
  ('Neighbour', 'Your porch light is still on. Just letting you know.', 'Only a kind reminder.')),
 ('jp-k08', JP, OK, 'sms', None, ('孫子（存好的號碼）', '阿嬤生日快樂！晚上打給妳。', '沒要錢、沒催你、沒叫你保密。'),
  ('Grandson (saved number)', 'Happy birthday, Grandma! I\'ll ring you tonight.', 'No money, no rush, no secrets.')),
]

for lang, col in (('zh-TW', 5), ('en', 6)):
    cards = []
    for row in C:
        cid, zone, kind, channel, case = row[:5]
        sender, text, why = row[col]
        card = {'id': cid, 'zone': zone, 'kind': kind, 'channel': channel}
        if case:
            card['caseId'] = case
        card.update({'sender': sender, 'text': text, 'why': why})
        cards.append(card)
    out = {'lang': lang, 'cards': cards}
    io.open('content/cards/%s.json' % lang, 'w', encoding='utf-8', newline='\n').write(json.dumps(out, ensure_ascii=False, indent=2) + '\n')
print('ok', len(C), 'cards')
