# -*- coding: utf-8 -*-
# 一次性工具：把第二區（歐洲・假包裹）5 關寫進 content/zh-TW.json 與 content/en.json。
# 結構與數值只寫一次（META），兩種語言只差文字（ZH / EN），確保雙語一致。
# 重跑會先移除既有的 europe 案件再寫入。用法：python scripts/zone2-seed.py
import io, json

ACCESSED = '2026-12-15'
SRC = {
 'ftc-text': dict(url='https://consumer.ftc.gov/articles/how-recognize-and-report-spam-text-messages', kind='consumer_agency',
                  ref='How to Recognize and Report Spam Text Messages', zh='美國聯邦貿易委員會（FTC）', en='US Federal Trade Commission (FTC)'),
 'ftc-parcel': dict(url='https://www.consumer.ftc.gov/blog/2020/02/text-message-about-your-fedex-package-really-scam', kind='consumer_agency',
                  ref='Is that text message about your package really a scam? (2020 consumer alert)', zh='美國聯邦貿易委員會（FTC）', en='US Federal Trade Commission (FTC)'),
 'ftc-phish': dict(url='https://consumer.ftc.gov/articles/how-recognize-and-avoid-phishing-scams', kind='consumer_agency',
                  ref='How To Recognize and Avoid Phishing Scams', zh='美國聯邦貿易委員會（FTC）', en='US Federal Trade Commission (FTC)'),
 'ncsc-text': dict(url='https://www.ncsc.gov.uk/collection/phishing-scams/report-scam-text-message', kind='gov_advisory',
                  ref='Report a scam text message', zh='英國國家網路安全中心（NCSC）', en='UK National Cyber Security Centre (NCSC)'),
 'ncsc-phish': dict(url='https://www.ncsc.gov.uk/guidance/suspicious-email-actions', kind='gov_advisory',
                  ref='Phishing scams: how to spot and report them', zh='英國國家網路安全中心（NCSC）', en='UK National Cyber Security Centre (NCSC)'),
 'ncsc-spot': dict(url='https://www.ncsc.gov.uk/collection/phishing-scams/spot-scams', kind='gov_advisory',
                  ref='How to spot a scam email, text message or call', zh='英國國家網路安全中心（NCSC）', en='UK National Cyber Security Centre (NCSC)'),
 'takefive-advice': dict(url='https://www.takefive-stopfraud.org.uk/advice/', kind='ngo',
                  ref='Protect yourself', zh='Take Five to Stop Fraud（英國防詐宣導）', en='Take Five to Stop Fraud (UK campaign)'),
 'takefive-imp': dict(url='https://www.takefive-stopfraud.org.uk/protect-yourself/impersonation-fraud/', kind='ngo',
                  ref='Impersonation scams', zh='Take Five to Stop Fraud（英國防詐宣導）', en='Take Five to Stop Fraud (UK campaign)'),
 'fraudsmart': dict(url='https://www.fraudsmart.ie/personal/fraud-scams/phone-fraud/smishing/', kind='ngo',
                  ref='Smishing', zh='FraudSMART（愛爾蘭防詐宣導）', en='FraudSMART (Ireland)'),
 'citizens': dict(url='https://www.citizensadvice.org.uk/consumer/scams/check-if-something-might-be-a-scam/', kind='ngo',
                  ref='Check if something might be a scam', zh='Citizens Advice（英國）', en='Citizens Advice (UK)'),
}

# (round id, clue id or None, [(reply id, persona, stall)])
META = [
 dict(id='eu-01-missed-parcel', level=1, scamType='parcel_delivery', channel='sms', countries=['GB','US'], period='2020-2025',
      sources=['ftc-text','ftc-parcel','ncsc-text'], tactics=['urgency','small_ask_first','authority'], tier='raccoon', patience=8, rec='granny',
      segs=[('s1','t-who'),('s2',None),('s3','t-fee'),('s4','t-link'),('s5','t-rush')],
      tells=[('t-who','unverifiable_identity'),('t-fee','unusual_payment'),('t-link','suspicious_link'),('t-rush','urgency_pressure')],
      rounds=[('r1',None,[('r1a','granny',2),('r1b','granny',2),('r1c','uncle',1)]),
              ('r2','c-card',[('r2a','granny',2),('r2b','tycoon',1),('r2c','uncle',1)]),
              ('r3','c-blast',[('r3a','granny',2),('r3b','uncle',2),('r3c','tycoon',1)])],
      clues=[('c-card','payment_method'),('c-blast','org_hint')]),
 dict(id='eu-02-fake-page', level=2, scamType='parcel_delivery', channel='popup', countries=['GB','IE','US'], period='2020-2025',
      sources=['ftc-text','fraudsmart','ncsc-phish'], tactics=['urgency','authority','small_ask_first'], tier='raccoon', patience=10, rec='uncle',
      segs=[('s1','t-addr'),('s2',None),('s3',None),('s4','t-card'),('s5','t-pass'),('s6','t-clock')],
      tells=[('t-addr','suspicious_link'),('t-card','credential_request'),('t-pass','credential_request'),('t-clock','urgency_pressure')],
      rounds=[('r1',None,[('r1a','uncle',2),('r1b','uncle',1),('r1c','granny',2)]),
              ('r2','c-three',[('r2a','uncle',2),('r2b','tycoon',1),('r2c','granny',2)]),
              ('r3',None,[('r3a','uncle',1),('r3b','uncle',2),('r3c','granny',2)]),
              ('r4','c-copy',[('r4a','uncle',2),('r4b','tycoon',2),('r4c','granny',2)])],
      clues=[('c-three','payment_method'),('c-copy','fake_domain_pattern')]),
 dict(id='eu-03-held-email', level=3, scamType='parcel_delivery', channel='email', countries=['GB','US'], period='2020-2025',
      sources=['ftc-phish','ncsc-phish','takefive-advice'], tactics=['urgency','authority','fear'], tier='raccoon', patience=10, rec='granny',
      segs=[('s1','t-sender'),('s2','t-generic'),('s3',None),('s4','t-button'),('s5','t-rush')],
      tells=[('t-sender','sender_mismatch'),('t-generic','generic_greeting'),('t-button','suspicious_link'),('t-rush','urgency_pressure')],
      rounds=[('r1',None,[('r1a','tycoon',2),('r1b','uncle',1),('r1c','granny',2)]),
              ('r2','c-nobody',[('r2a','tycoon',2),('r2b','uncle',1),('r2c','granny',2)]),
              ('r3',None,[('r3a','tycoon',2),('r3b','uncle',2),('r3c','granny',1)]),
              ('r4','c-nothing',[('r4a','tycoon',2),('r4b','uncle',2),('r4c','granny',2)])],
      clues=[('c-nobody','org_hint'),('c-nothing','script_pattern')]),
 dict(id='eu-04-safe-account', level=4, scamType='authority_impersonation', channel='call', countries=['GB'], period='2020-2025',
      sources=['takefive-imp','citizens','ncsc-spot'], tactics=['authority','fear','urgency'], tier='raccoon', patience=10, rec='tycoon',
      segs=[('s1','t-bank'),('s2','t-know'),('s3',None),('s4','t-scare'),('s5','t-safe')],
      tells=[('t-bank','authority_claim'),('t-know','unverifiable_identity'),('t-scare','urgency_pressure'),('t-safe','unusual_payment')],
      rounds=[('r1',None,[('r1a','tycoon',2),('r1b','uncle',1),('r1c','granny',2)]),
              ('r2','c-safe',[('r2a','tycoon',2),('r2b','uncle',2),('r2c','granny',1)]),
              ('r3',None,[('r3a','tycoon',2),('r3b','uncle',1),('r3c','granny',2)]),
              ('r4','c-gang',[('r4a','tycoon',2),('r4b','uncle',2),('r4c','granny',2)])],
      clues=[('c-safe','payment_method'),('c-gang','role_hint')]),
 dict(id='eu-05-phone-room', level=5, scamType='parcel_delivery', channel='call', countries=['GB','IE','US'], period='2020-2025',
      sources=['takefive-imp','fraudsmart','ftc-text'], tactics=['authority','urgency','fear','secrecy_isolation'], tier='hamster', patience=14, rec='uncle',
      segs=[('s1','t-boss'),('s2',None),('s3','t-rush'),('s4','t-card'),('s5','t-safe'),('s6','t-alone')],
      tells=[('t-boss','authority_claim'),('t-rush','urgency_pressure'),('t-card','credential_request'),('t-safe','unusual_payment'),('t-alone','request_secrecy')],
      rounds=[('r1',None,[('r1a','uncle',3),('r1b','granny',1),('r1c','tycoon',2)]),
              ('r2','c-phones',[('r2a','uncle',2),('r2b','granny',2),('r2c','tycoon',2)]),
              ('r3',None,[('r3a','uncle',3),('r3b','granny',2),('r3c','tycoon',2)]),
              ('r4','c-up',[('r4a','uncle',2),('r4b','granny',2),('r4c','tycoon',3)]),
              ('r5','c-random',[('r5a','uncle',3),('r5b','granny',2),('r5c','tycoon',2)])],
      clues=[('c-phones','org_hint'),('c-up','role_hint'),('c-random','script_pattern')]),
]

ZH = {
 'eu-01-missed-parcel': dict(title='包裹沒送到？', alias='快遞浣熊', sender='簡訊：不認識的號碼',
  summary='一則簡訊說你的包裹沒送到，補一點點運費就會再送。可是你有在等包裹嗎？',
  note='改寫自英國與美國官方示警的「假包裹簡訊」類型，非單一案件。',
  seg={'s1':'某快遞：您的包裹今天沒送到。','s2':'包裹編號：EX-0000-EXAMPLE','s3':'請補 1.99 運費，我們才會再送一次。','s4':'點這裡付款：parcel-redelivery.example','s5':'12 小時內沒付，包裹就退回。'},
  tell={'t-who':('不知道是誰傳的','你有在等包裹嗎？誰都可以在簡訊裡寫「某快遞」。'),
        't-fee':('要你補一點點錢','錢很少，讓你覺得付了也沒差。他要的不是 1.99，是你的卡片資料。'),
        't-link':('叫你點連結','連結會帶你去假網站。想查包裹，自己打開快遞的官方網站或 App。'),
        't-rush':('催你快一點','給很短的時間，讓你來不及想，也來不及問別人。')},
  round={'r1':('您好，請點簡訊裡的連結，付 1.99 就會再送。',{
           'r1a':('包裹？是不是我訂的假牙黏膠？你幫我看一下裡面是什麼。','我……看不到裡面。您先點連結。'),
           'r1b':('連結是什麼？我用力按了，沒有反應。喔，我按的是遙控器。','不是遙控器！'),
           'r1c':('點了。跑出一隻貓的影片，好可愛，我看完再說。','不要看影片！回來！')}),
         'r2':('付款的時候，請輸入您的卡片號碼。',{
           'r2a':('卡片喔，我有圖書館的借書證。號碼很長，我唸給你。','不是借書證！我只要銀行卡的號碼！其他我都不要！'),
           'r2b':('1.99？太少了，我付一百萬，不用找。你們收金幣嗎？','不收金幣……我只要卡片號碼就好……'),
           'r2c':('卡片在皮夾，皮夾在外套，外套在洗衣機裡轉。','洗衣機？！……我只是要一個卡片號碼啊。')}),
         'r3':('再不付，包裹真的要退回去了！',{
           'r3a':('退回去也好。你順便幫我退一雙鞋，太緊了。','我又不是真的快遞——我是說，我們不收鞋子！這則簡訊我傳給一大堆人，就你最難搞！'),
           'r3b':('退給誰？我根本沒買東西。是你送我的嗎？謝謝你。','不是我送的！這則簡訊我傳給一大堆人，誰知道你沒買！'),
           'r3c':('退吧。我再買十個，每個都麻煩你送，一天送一個。','十個……我今天已經傳了幾千則簡訊，好累……')})},
  clue={'c-card':'他要的不是 1.99，是你的銀行卡號碼','c-blast':'同一則簡訊亂傳給一大堆號碼，不管你有沒有買東西'},
  owl='沒有包裹，也沒有運費。那則簡訊只想騙你點連結。',
  lesson='快遞不會傳簡訊叫你點連結補錢。想查包裹，自己打開官方網站或 App。',
  todo=['不要點簡訊裡的連結。','有在等包裹，就自己到快遞的官方網站或 App 查。','把簡訊刪掉，並且檢舉。']),
 'eu-02-fake-page': dict(title='假的付款網頁', alias='網頁浣熊', sender='網頁：包裹補運費',
  summary='點了連結，跳出一個很像快遞的網頁。為了 1.99 的運費，它要你整張卡片的資料，連密碼都要。',
  note='改寫自英國、愛爾蘭與美國官方示警的「假網站騙卡片資料」類型，非單一案件。',
  seg={'s1':'網址：parcel-redelivery.example/pay','s2':'某快遞｜再送一次','s3':'應付金額：1.99','s4':'請輸入卡片號碼、到期日、背面三個數字','s5':'請輸入生日和銀行密碼','s6':'剩下 04:59，時間到訂單就取消'},
  tell={'t-addr':('網址怪怪的','看起來很像快遞的網站，可是網址不是那家公司的。假網站可以做得跟真的一模一樣。'),
        't-card':('要整張卡的資料','有了這些，他就能拿你的卡去買東西。'),
        't-pass':('連密碼都要','付運費不需要生日，更不需要密碼。沒有任何公司會問你銀行密碼。'),
        't-clock':('假的倒數','倒數是嚇你的。時間到了，什麼都不會發生。')},
  round={'r1':('線上客服您好。請把卡片正面的號碼打在格子裡。',{
           'r1a':('正面寫著「超市會員卡」。下面有一隻企鵝。','不是會員卡！是銀行卡！'),
           'r1b':('格子太小，我的手指太粗，一次按到三個字。','慢慢按……我等你。'),
           'r1c':('號碼喔？給你我家的電話好不好？有空打來聊天。','我不要聊天！')}),
         'r2':('再來是卡片背面的三個數字。',{
           'r2a':('背面有三個數字，還有我寫的買菜清單。蛋、牛奶、衛生紙……','不要唸買菜清單！我只要那三個數字，有了它卡片才能用！'),
           'r2b':('我的卡是純金的，背面刻的是我的臉，沒有數字。','沒有三個數字？！那這張卡我不能用啊！'),
           'r2c':('三個數字？我最喜歡七。七、七、七，可以嗎？','不能自己選！要卡片上的那三個，不然刷不過！')}),
         'r3':('最後請輸入生日和銀行密碼。',{
           'r3a':('密碼我寫在紙上，紙貼在冰箱上。我去看，你等我。','又要等……'),
           'r3b':('我的密碼就是「密碼」。不對，是「我的密碼」。等等，我忘了。','到底是哪一個！'),
           'r3c':('生日喔，那天你要來吃蛋糕嗎？我烤兩個。','我不吃蛋糕……')}),
         'r4':('倒數快結束了，請快一點！',{
           'r4a':('倒數到零會怎樣？放煙火嗎？我等著看。','不會放煙火！什麼都不會發生！倒數是假的……我是說，快點啦！'),
           'r4b':('這個網頁做得真漂亮，多少錢？我買下來。','這是照著真的快遞網站抄的，不能賣……啊，我說了什麼。'),
           'r4c':('時間到了嗎？我重新整理，它又從五分鐘開始了耶。','不要重新整理！那個倒數是假的，網頁也是抄來的……唉。')})},
  clue={'c-three':'卡片號碼加背面三個數字，就能拿你的卡去買東西','c-copy':'假網站是照著真的抄的，倒數也是假的'},
  owl='那個網頁長得跟真的一樣，只有網址不一樣。你打進去的每個字，都直接送到騙子手上。',
  lesson='從簡訊連結點進去的網頁，不要輸入卡片資料。沒有任何公司會問你銀行密碼。',
  todo=['要付錢或查包裹，自己打開官方網站或 App，不要從簡訊點進去。','沒有人需要你的銀行密碼，誰問都不要給。','已經輸入卡片資料了，馬上打給銀行。']),
 'eu-03-held-email': dict(title='包裹被扣住了', alias='倉庫浣熊', sender='收件匣',
  summary='一封信說你的包裹放在倉庫，要你按按鈕確認地址，不然今天就丟掉。',
  note='改寫自英國與美國官方示警的「假冒快遞的釣魚信」類型，非單一案件。',
  seg={'s1':'寄件者：某快遞客服 <help@parcel-held-notice.example>','s2':'親愛的客戶：','s3':'您的包裹放在倉庫，等您確認地址。','s4':'請按下面的按鈕確認：［確認地址］','s5':'今天沒有確認，包裹就會被丟掉。'},
  tell={'t-sender':('寄件信箱怪怪的','名字寫「某快遞客服」，後面的信箱卻跟那家公司沒關係。名字可以亂寫，要看信箱。'),
        't-generic':('不知道你叫什麼','真的快遞知道收件人的名字。「親愛的客戶」是同一封信寄給好幾千人。'),
        't-button':('按鈕會帶你去別的地方','按鈕上寫什麼都可以，按下去會到哪裡，你看不出來。'),
        't-rush':('今天就要','急到不讓你問別人。真的包裹不會一天就丟掉。')},
  round={'r1':('您好，請按信裡的按鈕確認地址。',{
           'r1a':('地址？我有十二棟房子，你要送哪一棟？我一棟一棟唸給你。','一棟就好……'),
           'r1b':('按鈕我按了。是電梯的按鈕，我現在在七樓。','不是電梯！'),
           'r1c':('倉庫冷不冷？我的包裹怕冷，你幫它蓋條毯子。','包裹不會冷……')}),
         'r2':('按下去之後，請填上名字和銀行卡資料。',{
           'r2a':('名字？你不是寄信給我嗎，怎麼不知道我叫什麼？','這封信我寄給好幾千人，哪知道誰是誰……啊。'),
           'r2b':('名字我會寫。我的名字有三十二劃，你等我一下。','三十二劃……好，反正我也不知道你叫什麼，你慢慢寫。'),
           'r2c':('我叫阿嬤。大家都這樣叫我。','阿嬤不是名字！可是我寄了幾千封，真的不知道你叫什麼……')}),
         'r3':('包裹今天就要被丟掉了，請快一點！',{
           'r3a':('丟掉吧。裡面只是一座城堡模型，我再買一座真的。','真的城堡？！'),
           'r3b':('丟哪個垃圾桶？我自己去撿，不麻煩你。','沒有垃圾桶……'),
           'r3c':('丟掉好可惜。你留著用吧，是一打襪子。','我不要襪子！')}),
         'r4':('……您到底有沒有在等包裹？',{
           'r4a':('沒有啊。我的東西都是管家去拿的。你呢？你有包裹嗎？','我也沒有！根本沒有包裹！……糟糕。'),
           'r4b':('有啊，我在等你說的這個。在哪裡？我去倉庫找你。','不要來！沒有倉庫，也沒有包裹！'),
           'r4c':('我每天都在等。等郵差、等孫子、等公車。','根本沒有包裹啦……我不想做了。')})},
  clue={'c-nobody':'他根本不知道你是誰，同一封信寄給好幾千人','c-nothing':'從頭到尾沒有包裹，也沒有倉庫'},
  owl='沒有包裹，沒有倉庫。那封信只有那顆按鈕，是真的想讓你按的。',
  lesson='信裡的按鈕不要亂按。寄件信箱怪怪的、又不知道你名字的信，就是亂寄的。',
  todo=['不要按信裡的按鈕或連結。','看寄件信箱：跟那家公司沒關係，就是假的。','把信標成垃圾信，刪掉。']),
 'eu-04-safe-account': dict(title='銀行打來了？', alias='銀行浣熊', sender='來電：不認識的號碼',
  summary='剛付完「運費」，就有人打來說他是銀行，說你的錢有危險，要你轉到「安全帳戶」。',
  note='改寫自英國防詐宣導的「假冒銀行、要求轉到安全帳戶」類型，非單一案件。把它接在假包裹之後是劇情安排。',
  seg={'s1':'您好，這裡是銀行的防詐騙小組。','s2':'您剛才是不是付了一筆 1.99 的運費？','s3':'請問現在方便講話嗎？','s4':'您的帳戶被壞人盯上了，錢很危險。','s5':'請馬上把錢轉到我們的「安全帳戶」。'},
  tell={'t-bank':('自稱銀行','誰都可以在電話裡說他是銀行。想確認，掛掉後自己打卡片背面的電話。'),
        't-know':('他怎麼知道？','知道你剛做了什麼，不代表他是銀行。也可能就是剛才騙你的那群人。'),
        't-scare':('先把你嚇到','說你的錢有危險，是要你一慌就照做。'),
        't-safe':('轉到「安全帳戶」','沒有「安全帳戶」這種東西。錢一轉過去，就是轉給騙子。')},
  round={'r1':('請您現在打開網路銀行，把錢全部轉出來。',{
           'r1a':('全部？那要轉三天。我的錢太多，銀行每次都當機。','三、三天？！'),
           'r1b':('網路銀行？我都用存錢筒。要我把小豬打破嗎？','不要打破小豬……'),
           'r1c':('打開了。咦，這是天氣預報。明天會下雨，你要帶傘。','我不要天氣預報！')}),
         'r2':('安全帳戶的號碼我唸給您，請記下來。',{
           'r2a':('不用唸。你們銀行我買下來好了，這樣錢就不用轉了。','不能買！錢一定要轉到那個帳戶，那是我們收錢的——我是說，那是安全的！'),
           'r2b':('好，我記在手上。啊，我剛洗手，沒了。再唸一次。','又要再唸？那個收錢的帳戶我每一通都要唸，唸到喉嚨痛！'),
           'r2c':('安全帳戶有多安全？有沒有養狗？','沒有狗……那只是我們用來收錢的帳戶……啊。')}),
         'r3':('您的錢隨時會被偷走，請快一點！',{
           'r3a':('被偷也沒關係，我床底下還有一箱。你要不要來數？','床底下……不行，我只能用電話。'),
           'r3b':('誰要偷？你叫他來聽電話，我罵他。','他……他現在不方便。'),
           'r3c':('小偷喔？我家的狗很兇，牠十五歲，沒有牙齒。','我不是在說那種小偷！')}),
         'r4':('您到底轉不轉！',{
           'r4a':('轉！不過我要先打給我的銀行問一下。你等我，不要掛。','不要打給銀行！……傳簡訊的那組怎麼給我這種客人！'),
           'r4b':('我轉了。我把椅子轉了三圈，頭好暈。','不是轉椅子！傳簡訊的那組說你很好騙，結果呢！'),
           'r4c':('你剛才說運費 1.99。奇怪，銀行怎麼知道我的包裹？','因為簡訊就是我們傳的——不對！我什麼都沒說！')})},
  clue={'c-safe':'「安全帳戶」是騙子自己收錢用的帳戶','c-gang':'傳包裹簡訊的和假裝銀行的，是同一群人'},
  owl='銀行沒有打給你。打來的，就是剛才傳包裹簡訊的那一群。',
  lesson='有人打來說「把錢轉到安全帳戶」，就是詐騙。掛掉，自己打卡片背面的電話問銀行。',
  todo=['掛電話。不用解釋，也不用客氣。','自己打銀行卡背面的電話，問帳戶有沒有事。','已經轉錢了，馬上打給銀行，並且報警。']),
 'eu-05-phone-room': dict(title='一整排手機', alias='組長倉鼠', sender='來電：已轉接',
  summary='浣熊們都搞不定你。腰上掛著一排手機的倉鼠組長親自接過電話，要把這一單做完。',
  note='綜合前四案的手法，改寫自英國、愛爾蘭與美國的官方示警，非單一案件。',
  seg={'s1':'我是組長。他們都搞不定你，換我來。','s2':'你的包裹和帳戶，現在都歸我管。','s3':'包裹今天就要銷毀，帳戶今天就要凍結。','s4':'把卡片號碼和背面三個數字唸給我。','s5':'不然就把錢轉到安全帳戶。','s6':'不要掛電話，也不要問別人。'},
  tell={'t-boss':('又換一個更大的','換一個聽起來更大的人來，是要讓你覺得事情很嚴重。'),
        't-rush':('兩件事一起嚇你','壞消息越多，你越慌。真的快遞和銀行不會一起打給你。'),
        't-card':('在電話裡要卡片資料','電話裡唸出去的號碼，收不回來。'),
        't-safe':('又是「安全帳戶」','聽到這四個字，就知道是騙子。'),
        't-alone':('不讓你問別人','他最怕你去問家人或銀行。一問就穿幫。')},
  round={'r1':('聽好，我很忙。卡片號碼，現在唸。',{
           'r1a':('好。卡片上寫：「集滿十點，送一杯紅茶」。我有八點了。','那是飲料店的卡！'),
           'r1b':('你很忙喔？忙什麼？有沒有按時吃飯？','我忙著……不關你的事！'),
           'r1c':('我的卡太多了，疊起來比你還高。你要第幾張？','隨便一張！')}),
         'r2':('（旁邊一直有手機在響）……等一下，你剛說什麼？',{
           'r2a':('你那邊好吵。是不是開手機店？我想買一支按鍵大一點的。','不是手機店！這一整排手機是用來傳簡訊的，不賣！'),
           'r2b':('好多鈴聲，好熱鬧。你們在辦喜事喔？恭喜恭喜。','不是喜事！是我這排手機在傳簡訊，一次傳幾千則！'),
           'r2c':('手機響了你怎麼不接？我幫你接，哪一支？','接不完！腰上一排、桌上一排，全都在傳簡訊！')}),
         'r3':('不要管手機！把錢轉到安全帳戶！',{
           'r3a':('安全帳戶？剛才那位也叫我轉。我問他有沒有養狗，他就哭了。','原來是你！他到現在還在哭！'),
           'r3b':('轉錢要去銀行。今天沒開，我明天穿漂亮一點再去。','不用穿漂亮！'),
           'r3c':('轉多少？我不會算小錢，一億以下我都叫零錢。','零……零錢？')}),
         'r4':('你再鬧，我今天收到的錢就不夠交上去了！',{
           'r4a':('交給誰？老師嗎？我以前作業也都交不出來。','不是老師！是那隻提公事包的狐狸，錢都要交給他！'),
           'r4b':('交不出來喔？阿嬤教你，老實說就好，人家會原諒你。','狐狸才不會原諒我！錢沒交給他，他會把我換掉！'),
           'r4c':('不夠多少？我補給你。不過我只收不付，你先給我。','我給你？！我的錢都要交給那隻提公事包的狐狸啊！')}),
         'r5':('最後一次！號碼唸不唸！',{
           'r5a':('唸！一、二、三……啊，這是我家電話。等等，你怎麼會有我的號碼？','我沒有！號碼是亂按的，剛好按到你！早知道就不按了！'),
           'r5b':('不唸。我孫子說，電話裡跟我要號碼的都是壞人。他當警察。','警察？！我的號碼都是亂打的，怎麼偏偏打到警察的阿嬤！'),
           'r5c':('唸完了啊。我唸得很小聲，你沒聽到嗎？再唸一次要加錢。','加錢？！亂打幾千個號碼，就你最難搞！我不打了！')})},
  clue={'c-phones':'組長有一整排手機，一次把同一則簡訊亂傳給幾千個號碼','c-up':'收到的錢不是組長的，要交給一隻「提公事包的狐狸」','c-random':'號碼是亂打的，不是因為知道你是誰'},
  owl='簡訊、假網頁、假銀行，都是同一層樓出來的。倉鼠管手機，錢卻不在他手上。下一站：那隻提公事包的狐狸。',
  lesson='包裹、銀行、組長，換再多人都是同一招：嚇你、催你、跟你要號碼，或叫你轉錢。聽到就掛。',
  todo=['不在電話裡唸卡片號碼、密碼或任何數字。','掛掉之後，自己查官方電話打回去問。','覺得怪就問家人或朋友。騙子最怕你問別人。']),
}

EN = {
 'eu-01-missed-parcel': dict(title='A missed parcel?', alias='Courier Raccoon', sender='Text: unknown number',
  summary='A text says your parcel was not delivered. Pay a tiny fee and they will bring it again. But were you waiting for a parcel?',
  note='Paraphrased from UK and US official warnings about fake parcel texts. Not a single case.',
  seg={'s1':'Parcel Company: We could not deliver your parcel today.','s2':'Parcel no.: EX-0000-EXAMPLE','s3':'Pay a 1.99 fee and we will bring it again.','s4':'Pay here: parcel-redelivery.example','s5':'No payment in 12 hours and the parcel goes back.'},
  tell={'t-who':('Who sent this?','Were you even waiting for a parcel? Anyone can type a courier name in a text.'),
        't-fee':('A tiny fee','The money is small, so paying feels harmless. He does not want 1.99. He wants your card details.'),
        't-link':('Tap this link','The link goes to a fake website. To check a parcel, open the real courier website or app yourself.'),
        't-rush':('Hurry up','A short deadline leaves you no time to think or to ask anyone.')},
  round={'r1':('Hello. Please tap the link in the text and pay 1.99. Then we bring it again.',{
           'r1a':('A parcel? Is it my denture glue? Have a peek inside for me.','I... can\'t see inside. Please tap the link first.'),
           'r1b':('What is a link? I pressed hard and nothing happened. Oh, that was the TV remote.','Not the remote!'),
           'r1c':('I tapped it. A cat video came up. So sweet. I\'ll finish it first.','Don\'t watch the video! Come back!')}),
         'r2':('When you pay, please type in your card number.',{
           'r2a':('A card? I have my library card. It has a very long number. I\'ll read it out.','Not the library card! I only want the bank card number! Nothing else!'),
           'r2b':('1.99? Too small. I\'ll pay a million. Keep the change. Do you take gold coins?','No gold coins... I only want the card number...'),
           'r2c':('The card is in my wallet. The wallet is in my coat. The coat is in the washing machine.','The washing machine?! ...All I want is one card number.')}),
         'r3':('Pay now or the parcel really will go back!',{
           'r3a':('Send it back, then. Could you return a pair of shoes for me too? They pinch.','I\'m not a real courier! I mean, no shoes! I sent this text to loads of people and you are the worst!'),
           'r3b':('Back to who? I never bought anything. Is it a present from you? Thank you.','It\'s not from me! I sent this text to loads of people. How would I know you bought nothing!'),
           'r3c':('Send it back. I\'ll buy ten more. You can bring one every day.','Ten... I\'ve sent thousands of texts today. I\'m so tired...')})},
  clue={'c-card':'He does not want 1.99. He wants your bank card number','c-blast':'The same text goes to loads of numbers, whether you ordered anything or not'},
  owl='No parcel. No fee. That text only wanted you to tap the link.',
  lesson='A courier will not text you a link to pay a fee. To check a parcel, open the real website or app yourself.',
  todo=['Don\'t tap links in a text.','Waiting for a parcel? Check it on the courier\'s real website or app.','Delete the text and report it.']),
 'eu-02-fake-page': dict(title='The fake payment page', alias='Web Page Raccoon', sender='Web page: parcel fee',
  summary='You tapped the link. A page that looks just like a courier asks for your whole card, and even your password, all for 1.99.',
  note='Paraphrased from UK, Irish and US official warnings about fake websites that steal card details. Not a single case.',
  seg={'s1':'Address: parcel-redelivery.example/pay','s2':'Parcel Company | Deliver again','s3':'To pay: 1.99','s4':'Enter card number, expiry date and the 3 numbers on the back','s5':'Enter your birthday and bank password','s6':'04:59 left. Then your order is cancelled'},
  tell={'t-addr':('Odd web address','It looks like the courier\'s site, but the address is not that company\'s. A fake site can look exactly like the real one.'),
        't-card':('Wants the whole card','With all of this he can go shopping with your card.'),
        't-pass':('Even your password','A delivery fee does not need your birthday, and never your password. No company asks for your bank password.'),
        't-clock':('A fake countdown','The countdown is there to scare you. When it ends, nothing happens.')},
  round={'r1':('Live chat here. Please type the number on the front of your card.',{
           'r1a':('The front says "Supermarket Club Card". There is a penguin under it.','Not the club card! The bank card!'),
           'r1b':('The box is too small. My fingers are too big. I hit three keys at once.','Take your time... I\'ll wait.'),
           'r1c':('A number? Have my home phone number. Ring me for a chat.','I don\'t want a chat!')}),
         'r2':('Next, the three numbers on the back of the card.',{
           'r2a':('The back has three numbers and my shopping list. Eggs, milk, loo roll...','Not the shopping list! Only those three numbers. The card won\'t work without them!'),
           'r2b':('My card is solid gold. The back has my face on it. No numbers.','No three numbers?! Then I can\'t use this card!'),
           'r2c':('Three numbers? I like seven best. Seven, seven, seven. Will that do?','You can\'t pick your own! It has to be the three on the card or it won\'t go through!')}),
         'r3':('Last, type your birthday and your bank password.',{
           'r3a':('My password is on a note. The note is on the fridge. I\'ll go and look. Wait there.','Waiting again...'),
           'r3b':('My password is "password". No, it\'s "my password". Hang on, I forgot.','Which one is it!'),
           'r3c':('My birthday? Are you coming for cake? I\'ll bake two.','I don\'t want cake...')}),
         'r4':('The countdown is nearly over. Please hurry!',{
           'r4a':('What happens at zero? Fireworks? I\'ll wait and see.','No fireworks! Nothing happens! The countdown is fake... I mean, hurry up!'),
           'r4b':('What a pretty page. How much? I\'ll buy it.','It\'s copied from the real courier site, so I can\'t sell... oh no, what did I say.'),
           'r4c':('Is time up? I refreshed the page and it went back to five minutes.','Don\'t refresh! The countdown is fake and the page is copied... oh dear.')})},
  clue={'c-three':'The card number plus the three numbers on the back is enough to shop with your card','c-copy':'The fake site is copied from the real one, and the countdown is fake too'},
  owl='That page looked just like the real one. Only the address was different. Every word you type goes straight to the scammer.',
  lesson='Never type card details into a page you reached from a text. No company asks for your bank password.',
  todo=['To pay or check a parcel, open the real website or app yourself. Don\'t go in from a text.','Nobody needs your bank password. Don\'t give it to anyone.','Already typed your card details? Call your bank right away.']),
 'eu-03-held-email': dict(title='Your parcel is stuck', alias='Warehouse Raccoon', sender='Inbox',
  summary='An email says your parcel is in a warehouse. Press the button to confirm your address, or it gets thrown away today.',
  note='Paraphrased from UK and US official warnings about phishing emails that pretend to be couriers. Not a single case.',
  seg={'s1':'From: Parcel Company Help <help@parcel-held-notice.example>','s2':'Dear customer,','s3':'Your parcel is in our warehouse. We need you to confirm your address.','s4':'Press the button below: [Confirm address]','s5':'If you don\'t confirm today, the parcel will be thrown away.'},
  tell={'t-sender':('Odd email address','The name says courier help, but the address has nothing to do with that company. Names are easy to fake. Check the address.'),
        't-generic':('Doesn\'t know your name','A real courier knows who the parcel is for. "Dear customer" means the same email went to thousands.'),
        't-button':('A button to somewhere else','A button can say anything. You can\'t see where it really takes you.'),
        't-rush':('It must be today','The rush stops you asking anyone. Real parcels are not thrown away in a day.')},
  round={'r1':('Hello. Please press the button in the email to confirm your address.',{
           'r1a':('My address? I have twelve houses. Which one? I\'ll read them all out.','Just one...'),
           'r1b':('I pressed the button. It was the lift button. I\'m on floor seven now.','Not the lift!'),
           'r1c':('Is the warehouse cold? My parcel feels the cold. Put a blanket on it.','Parcels don\'t get cold...')}),
         'r2':('After you press it, fill in your name and bank card details.',{
           'r2a':('My name? You wrote to me. Don\'t you know my name?','I sent this email to thousands of people. How would I know who\'s who... oh.'),
           'r2b':('I can write my name. It\'s a very long name. Give me a minute.','A long name... fine. I don\'t know your name anyway, so take your time.'),
           'r2c':('My name is Granny. Everyone calls me that.','Granny is not a name! But I sent thousands, so I really don\'t know yours...')}),
         'r3':('Your parcel will be thrown away today. Please hurry!',{
           'r3a':('Throw it away. It\'s only a toy castle. I\'ll buy a real one.','A real castle?!'),
           'r3b':('Which bin? I\'ll fetch it myself. No trouble.','There is no bin...')
           ,
           'r3c':('What a waste. You keep it. It\'s twelve pairs of socks.','I don\'t want socks!')}),
         'r4':('...Are you even waiting for a parcel?',{
           'r4a':('No. My butler collects my things. And you? Do you have a parcel?','No! There is no parcel at all! ...Oops.'),
           'r4b':('Yes, the one you told me about. Where is it? I\'ll come to the warehouse.','Don\'t come! There is no warehouse and no parcel!'),
           'r4c':('I wait every day. For the postman, for my grandson, for the bus.','There is no parcel... I don\'t want this job any more.')})},
  clue={'c-nobody':'He has no idea who you are. The same email went to thousands','c-nothing':'There never was a parcel, or a warehouse'},
  owl='No parcel. No warehouse. The only real thing in that email was the button they wanted you to press.',
  lesson='Don\'t press buttons in emails like this. An odd address and no name means it was sent to everyone.',
  todo=['Don\'t press buttons or links in the email.','Look at the sender\'s address. If it isn\'t the company\'s, it is fake.','Mark the email as junk and delete it.']),
 'eu-04-safe-account': dict(title='The bank is calling?', alias='Bank Raccoon', sender='Incoming call: unknown number',
  summary='Right after you paid the "fee", someone phones. He says he is your bank, your money is in danger, and you must move it to a "safe account".',
  note='Paraphrased from UK fraud-awareness advice on bank impersonation and "safe account" calls. Not a single case. Linking it to the parcel text is our story.',
  seg={'s1':'Hello, this is the fraud team at your bank.','s2':'Did you just pay a 1.99 delivery fee?','s3':'Is now a good time to talk?','s4':'Bad people are watching your account. Your money is in danger.','s5':'Move your money to our "safe account" right now.'},
  tell={'t-bank':('Says he is the bank','Anyone can say "I\'m the bank" on the phone. To check, hang up and call the number on the back of your card.'),
        't-know':('How does he know?','Knowing what you just did does not make him the bank. He could be one of the people who just tricked you.'),
        't-scare':('Scares you first','Saying your money is in danger is meant to make you panic and obey.'),
        't-safe':('The "safe account"','There is no such thing as a "safe account". Money you move there goes to the scammers.')},
  round={'r1':('Please open your online banking now and move all your money out.',{
           'r1a':('All of it? That takes three days. I have so much the bank always crashes.','Th-three days?!'),
           'r1b':('Online banking? I use a piggy bank. Shall I smash the pig?','Don\'t smash the pig...'),
           'r1c':('It\'s open. Oh, this is the weather. Rain tomorrow. Take an umbrella.','I don\'t want the weather!')}),
         'r2':('I will read you the safe account number. Please write it down.',{
           'r2a':('Don\'t bother. I\'ll buy your bank. Then the money needn\'t move.','You can\'t buy it! The money must go to that account. It\'s where we collect... I mean, it\'s safe!'),
           'r2b':('Right, I wrote it on my hand. Oh, I washed my hands. Say it again.','Again? I read out that collecting account on every call. My throat hurts!'),
           'r2c':('How safe is the safe account? Is there a guard dog?','No dog... it\'s only the account we collect money in... oops.')}),
         'r3':('Your money could be stolen any second. Please hurry!',{
           'r3a':('Never mind if it\'s stolen. I have another box under the bed. Want to count it?','Under the bed... no, I can only do phones.'),
           'r3b':('Who is stealing it? Put him on. I\'ll tell him off.','He... he is busy right now.'),
           'r3c':('A thief? My dog is very fierce. He is fifteen and has no teeth.','Not that kind of thief!')}),
         'r4':('Are you moving the money or not!',{
           'r4a':('Yes! But first I\'ll ring my bank to check. Wait there. Don\'t hang up.','Don\'t ring the bank! ...Why did the texting team send me this one!'),
           'r4b':('I moved it. I spun my chair round three times. I\'m dizzy.','Not the chair! The texting team said you\'d be easy!'),
           'r4c':('You said a 1.99 fee. Funny. How does the bank know about my parcel?','Because we sent the text... no! I said nothing!')})},
  clue={'c-safe':'The "safe account" is the scammers\' own account for collecting money','c-gang':'The parcel texters and the fake bank are the same gang'},
  owl='Your bank did not call you. The caller came from the same gang that sent the parcel text.',
  lesson='If a caller says "move your money to a safe account", it is a scam. Hang up and call the number on the back of your card.',
  todo=['Hang up. No need to explain or be polite.','Call the number on the back of your bank card and ask if all is well.','Already moved money? Call your bank right away and tell the police.']),
 'eu-05-phone-room': dict(title='A whole row of phones', alias='Team Leader Hamster', sender='On call: transferred',
  summary='The raccoons can\'t handle you. The hamster team leader, with a row of phones on his belt, takes the call himself.',
  note='Combines the tricks from the four cases before it. Paraphrased from UK, Irish and US official warnings. Not a single case.',
  seg={'s1':'I am the team leader. They couldn\'t handle you, so now it\'s me.','s2':'Your parcel and your account are both my job now.','s3':'Your parcel gets destroyed today and your account gets frozen today.','s4':'Read me your card number and the three numbers on the back.','s5':'Or move your money to the safe account.','s6':'Don\'t hang up, and don\'t ask anyone else.'},
  tell={'t-boss':('An even bigger boss','Bringing in someone who sounds more important is meant to make it feel serious.'),
        't-rush':('Two scares at once','The more bad news, the more you panic. A real courier and a real bank do not call you together.'),
        't-card':('Card details by phone','Numbers you read out on the phone can\'t be taken back.'),
        't-safe':('"Safe account" again','When you hear those words, you know it is a scammer.'),
        't-alone':('Don\'t ask anyone','He is most afraid of you asking family or your bank. One question and the trick falls apart.')},
  round={'r1':('Listen. I\'m busy. Card number. Now.',{
           'r1a':('Right. The card says: "Collect ten stamps, get a free tea." I have eight.','That\'s a café card!'),
           'r1b':('Busy, are you? Doing what? Are you eating properly?','I\'m busy with... none of your business!'),
           'r1c':('I have so many cards the pile is taller than you. Which one?','Any one!')}),
         'r2':('(Phones keep ringing beside him.) ...Hang on, what did you say?',{
           'r2a':('It\'s noisy there. Is it a phone shop? I\'d like one with big buttons.','It\'s not a shop! This row of phones is for sending texts. Not for sale!'),
           'r2b':('So many ringtones. How jolly. Is it a wedding? Congratulations!','It\'s not a wedding! My phones are sending texts, thousands at a time!'),
           'r2c':('Your phone is ringing. Shall I answer for you? Which one?','I can\'t answer them all! A row on my belt, a row on the desk, all sending texts!')}),
         'r3':('Forget the phones! Move the money to the safe account!',{
           'r3a':('Safe account? The last one said that too. I asked if it had a guard dog and he cried.','That was YOU! He is still crying!'),
           'r3b':('I have to go to the bank for that. It\'s shut. I\'ll dress up nicely and go tomorrow.','No dressing up!'),
           'r3c':('How much? I\'m no good with small money. Anything under a billion is loose change.','Loose... change?')}),
         'r4':('Keep this up and I won\'t have enough money to hand over today!',{
           'r4a':('Hand over to who? Teacher? I never handed my homework in either.','Not teacher! The fox with the briefcase. All the money goes to him!'),
           'r4b':('Can\'t hand it in? Just tell the truth, dear. They will forgive you.','The fox won\'t forgive me! No money for him and he swaps me for someone else!'),
           'r4c':('How much are you short? I\'ll top it up. But I only take money. You pay me first.','I pay YOU?! All my money goes to the fox with the briefcase!')}),
         'r5':('Last time! Will you read the number or not!',{
           'r5a':('Yes! One, two, three... oh, that\'s my phone number. Wait. How did you get my number?','I didn\'t! I dial numbers at random and got you! I wish I hadn\'t!'),
           'r5b':('No. My grandson says anyone who asks for numbers on the phone is a crook. He\'s a policeman.','Police?! I dial at random and I get a policeman\'s granny!'),
           'r5c':('I already read it. Very quietly. Didn\'t you hear? Saying it again costs extra.','Extra?! Thousands of random numbers and you are the hardest! I\'m done!')})},
  clue={'c-phones':'The team leader has rows of phones that send one text to thousands of random numbers','c-up':'The money is not his to keep. It goes to "a fox with a briefcase"','c-random':'They dial at random. They do not know who you are'},
  owl='The text, the fake page, the fake bank: all from one floor. The hamster runs the phones, but he does not keep the money. Next stop: the fox with the briefcase.',
  lesson='Parcel, bank, team leader: new voices, same trick. They scare you, rush you, and ask for numbers or a transfer. When you hear it, hang up.',
  todo=['Never read card numbers, passwords or any codes out on the phone.','Hang up, then find the real number yourself and call it.','If it feels odd, ask family or a friend. Scammers hate it when you ask.']),
}

SAFETY = {'zh-TW': None, 'en': None}  # 沿用各檔的 defaultSafetyNotice
GB_CHANNEL = {
 'zh-TW': {'country':'GB','name':'可疑簡訊檢舉（英國）','how':'把簡訊免費轉寄到 7726','verified':True},
 'en': {'country':'GB','name':'Report a scam text (UK)','how':'Forward the text free to 7726','verified':True},
}

def build(lang, T):
    out=[]
    for m in META:
        t=T[m['id']]
        pub='zh' if lang=='zh-TW' else 'en'
        c={
          'id':m['id'],'zone':'europe','level':m['level'],'title':t['title'],'summary':t['summary'],
          'scamType':m['scamType'],'channel':m['channel'],
          'origin':{'countries':m['countries'],'period':m['period'],'note':t['note']},
          'sources':[{'publisher':SRC[k][pub],'reference':SRC[k]['ref'],'url':SRC[k]['url'],'kind':SRC[k]['kind'],'verified':True,'accessed':ACCESSED} for k in m['sources']],
          'tactics':m['tactics'],
          'villain':{'tier':m['tier'],'alias':t['alias']},
          'patience':m['patience'],
          'message':{'senderLabel':t['sender'],'segments':[]},
          'tells':[], 'bait':{'recommendedPersona':m['rec'],'rounds':[]}, 'clues':[],
        }
        for sid,tell in m['segs']:
            seg={'id':sid,'text':t['seg'][sid]}
            if tell: seg['tellId']=tell
            c['message']['segments'].append(seg)
        for tid,cat in m['tells']:
            label,expl=t['tell'][tid]
            c['tells'].append({'id':tid,'category':cat,'label':label,'explanation':expl})
        for rid,clue,reps in m['rounds']:
            scammer,texts=t['round'][rid]
            r={'id':rid,'scammer':scammer}
            if clue: r['revealsClueId']=clue
            r['replies']=[{'id':yid,'persona':p,'text':texts[yid][0],'stall':st,'reaction':texts[yid][1]} for yid,p,st in reps]
            c['bait']['rounds'].append(r)
        for cid,typ in m['clues']:
            c['clues'].append({'id':cid,'type':typ,'label':t['clue'][cid]})
        c['debrief']={'owlSummary':t['owl'],'lesson':t['lesson'],'whatToDo':t['todo']}
        out.append(c)
    return out

for lang,T in (('zh-TW',ZH),('en',EN)):
    p='content/%s.json'%lang
    d=json.load(io.open(p,encoding='utf-8'))
    d['cases']=[c for c in d['cases'] if c['zone']!='europe']
    for c in build(lang,T):
        c['safetyNotice']=d['defaultSafetyNotice']
        c['compliance']={'deidentified':True,'paraphrased':True,'noOperationalDetail':True}
        d['cases'].append(c)
    d['reportChannels']=[ch for ch in d['reportChannels'] if ch['country']!='GB']+[GB_CHANNEL[lang]]
    io.open(p,'w',encoding='utf-8',newline='\n').write(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
print('ok')
