"""All displayed numbers come from typed facts. No generated prose is accepted."""
from decimal import Decimal
from .contracts import Answer, Fact


def local(p, choices):
    return choices.split("|")[("en","hi","hinglish").index(p.language)]


LABELS = {
 "days":"Days|दिन|Din",
"income":"Income|आय|Aamdani","spend":"Spending|खर्च|Kharch","gross":"Gross purchases|कुल खरीद|Kul kharid",
"savings":"Savings|बचत|Bachat","refunds":"Net refunds|शुद्ध रिफंड|Net refund","count":"Records|लेनदेन|Transactions",
"net":"Cash flow|नकदी प्रवाह|Cash flow","remaining":"Budget left|शेष बजट|Bacha budget",
"limit":"Assumed budget|माना गया बजट|Maana budget","daily":"Daily average|दैनिक औसत|Roz ka average",
"prior":"Previous|पिछला|Pichla","change":"Change|बदलाव|Badlav","rate":"Relative change|प्रतिशत बदलाव|Badlav",
"balance":"Closing balance|अंतिम शेष|Closing balance","net_worth":"Net worth|कुल संपत्ति मूल्य|Net worth",
"assets":"Assets|संपत्ति|Assets","debt":"Debt|कर्ज|Karz","liquidity":"Available liquidity|उपलब्ध नकदी|Available cash",
"low":"Lower estimate|निचला अनुमान|Low estimate","median":"Median|मध्य अनुमान|Beech ka estimate",
"high":"Upper estimate|ऊपरी अनुमान|High estimate","amount":"Assumption|मान्यता|Assumption",
"before":"Before|पहले|Pehle","after":"After|बाद में|Baad mein","target":"Target|लक्ष्य|Target",
"funded":"Funded|जमा|Jama","runway":"Runway|कितने दिन|Kitne din","positive":"Positive savings weeks|बचत वाले सप्ताह|Bachat wale hafte",
"frequency":"Scenario frequency|परिदृश्य आवृत्ति|Scenario frequency","baseline":"Baseline|आधार|Baseline",
"reduced":"Reduced spending|घटा खर्च|Kam kharch","added":"Additional contributions|अतिरिक्त योगदान|Extra jama",
"entry":"Transaction|लेनदेन|Transaction","candidate":"Possible repeat|संभावित आवर्ती भुगतान|Possible repeat",
"group":"Purchases|खरीद|Kharid","delta":"Contribution|अंतर|Farak","months":"Months|महीने|Mahine",
"weeks":"Covered weeks|पूरे सप्ताह|Poore hafte","reduction":"Reduction|कटौती|Kami"}
MESSAGES={
"clarify":"Please specify the account, period or amount. For a budget, enter a monthly limit.|खाता, अवधि या राशि स्पष्ट करें। बजट के लिए मासिक सीमा दें।|Account, period ya amount batayein. Budget ki monthly limit dein.",
"unsupported":"I can explain records and scenarios only. I cannot act or recommend financial products.|मैं केवल रिकॉर्ड और परिदृश्य समझा सकता हूँ। लेनदेन या उत्पाद की सलाह नहीं दे सकता।|Main records aur scenarios samjha sakta hoon. Transaction ya product advice nahi de sakta.",
"incomplete":"Coverage is incomplete. Check the statement dates before comparing totals.|विवरण अधूरा है। तारीखें जाँचें।|Statement adhoora hai. Dates check karein.",
"unavailable":"The required history, assumptions or permissions are unavailable.|ज़रूरी जानकारी या अनुमति उपलब्ध नहीं है।|Zaroori data ya permission nahi hai.",
"ok":"Recorded activity|दर्ज गतिविधि|Recorded activity"}
KB={
"budget":"Budget left is the limit minus net spending. It is separate from your balance.|बजट शेष सीमा में से शुद्ध खर्च घटाकर मिलता है। यह बैंक शेष से अलग है।|Limit se net kharch ghataane par budget bachta hai. Yeh bank balance se alag hai.",
"wealth":"Net worth is recorded assets less outstanding debt.|कुल संपत्ति मूल्य में से कर्ज घटाया जाता है।|Assets se karz ghata kar net worth milti hai.",
"forecast":"Forecast intervals show uncertainty. Synthetic calibration cannot guarantee outcomes.|पूर्वानुमान में अनिश्चितता है। यह गारंटी नहीं है।|Forecast ek andaaza hai, guarantee nahi.",
"privacy":"Memory is optional. Withdraw memory permission in Privacy to erase saved topics.|गोपनीयता में मेमोरी बंद करने पर सहेजे विषय मिटेंगे।|Privacy mein memory band karne se saved topics mitenge.",
"savings":"Savings equal income minus net spending.|आय से शुद्ध खर्च घटाना बचत है।|Aamdani se net kharch hata kar bachat milti hai.",
"cashflow":"Cash flow includes transfers as well as income and spending.|नकदी प्रवाह में ट्रांसफर भी शामिल हैं।|Cash flow mein transfers bhi shaamil hain.",
"summary":"Choose an account and inspect the evidence for each answer.|खाता चुनें और उत्तर का प्रमाण देखें।|Account select karke evidence dekhein."}


def display(f,a):
    if f.unit=="money":
        return f'{a["currency"]} {Decimal(f.value).scaleb(-a["scale"]):,.{a["scale"]}f}'
    if f.unit=="bps":
        return f"{Decimal(f.value)/100:.2f}%"
    return str(f.value)


def result(p,a,status="ok",facts=(),method="",refs=(),source="P03",coverage="complete",more=False,message=""):
    if status!="ok":
        facts,refs,coverage=[],[],status
    lines=[]
    for f in facts:
        if abs(f.value)>2**53-1 or f.label not in LABELS or not f.source:
            raise ValueError("Unsafe fact")
        lines.append(local(p,LABELS[f.label])+" · "+display(f,a))
    return Answer(status=status,answer=message or (" · ".join(lines[:2]) if lines else local(p,MESSAGES[status])),
        plan=p,currency=a["currency"],scale=a["scale"],facts=list(facts),coverage=coverage,
        evidence=list(refs),method=method,source=source,more=more)


def fact(label,value,unit="money",detail="",source="ledger"):
    return Fact(label=label,value=value,unit=unit,detail=detail,source=source)

