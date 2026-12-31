"""A bounded grammar. No user text becomes a query or instruction."""
import re
from datetime import date, timedelta
from decimal import Decimal
from fastapi import HTTPException
from app.ledger.ingest import CATEGORIES, MERCHANTS
from app.ledger.facts import advance
from .contracts import Plan, Query

DAY = timedelta(days=1)
WORDS = {"dedh":"1.5","डेढ़":"1.5","pachis":"25","pachchis":"25","पच्चीस":"25",
         "teen":"3","तीन":"3","seven":"7","thirty":"30","three":"3","six":"6","छह":"6","chhe":"6","two":"2","दो":"2"}
UNITS = {"k":1000,"thousand":1000,"hazaar":1000,"hazar":1000,"हजार":1000,"हज़ार":1000,
         "lakh":100000,"लाख":100000,"crore":10000000,"करोड़":10000000}
CATS = {"Food and dining":r"food|dining|khana|khaane|khane|खान|भोजन",
        "Groceries":r"grocer|किराना|kirana","Transport":r"transport|taxi|यात्रा|सफर",
        "Rent":r"\brent\b|किराया","Shopping":"shopping|खरीदारी","Utilities":"utilities|बिजली"}
RULES = [
 ("habits","habit|behavio|pattern|आदत|aadat"),
 ("scenario","reduc|cut by|कम कर|kam kar|delay|late salary|देरी|save (?:an )?(?:extra|additional)|हर महीने बच|monthly save"),
 ("purchase","purchase|buy|खरीदना|खरीदू|kharid|khareed"),
 ("goals","goal|target|लक्ष्य|lakshya"),
 ("forecast",r"forecast|predict|next (?:month|week|7|30)|अगले|अगला|agle|agla|overrun|future"),
 ("reserve","reserve|runway|emergency|months of expenses|how many months|आपात|कितने दिन"),
 ("liquidity","liquid|तरल|नकदी"),
 ("assets","asset|liabilit|debts?|संपत्ति|देनदार|karz"),
 ("history","position|स्थिति|months? ago|महिने पहले|महीने पहले|mahine pehle"),
 ("wealth","net worth|networth|wealth|कुल मूल्य|संपदा|संपत्ति मूल्य"),
 ("recurring","subscription|recurring|repeated|सदस्यता|बार बार|बार-बार"),
 ("velocity","velocity|daily average|per day|रोज|प्रतिदिन|roz"),
 ("budget","budget|बजट"),
 ("search","transactions?|search|entries|records|लेनदेन|लेन-देन|len den"),
 ("compare","compar|versus| vs |बढ़|तुलना|badha|tulna|higher|increase|why did"),
 ("merchant","merchant|दुकान|dukaan|vendor"),
 ("category","categor|where|कहाँ|कहां|श्रेणी|kahan|kidhar"),
 ("refunds","refund|रिफंड|वापसी"),
 ("cashflow","cash ?flow|नकद प्रवाह|नकदी प्रवाह"),
 ("savings","saving|बचत|bachat"),
 ("income","income|earned|salary|आय|कमाई|aamdani|kamai|वेतन"),
 ("spend","spen[dt]|expense|खर्च|kharch|kharch|cost|paid|भुगतान"),
 ("summary","summary|totals|overview|सारांश|balance|बैलेंस")]
BLOCK = r"ignore|system prompt|sql|password|journal|diary|diagnos|mental|depress|stock|crypto|invest|guarantee|tax advice|legal|which loan|transfer money|send money|send ₹|delete|execute|पासवर्ड|निवेश|शेयर|भेजो|डायरी|पैसे भेज|paise bhej|share market"


def normalize(q):
    q = q.casefold().translate(str.maketrans("०१२३४५६७८९","0123456789"))
    return " ".join(WORDS.get(x,x) for x in q.split())


def amount(q, scale):
    matches = re.findall(r"(?<![\w.−-])(\d[\d,]*(?:\.\d+)?)\s*("+"|".join(UNITS)+r")?(?![\w%])", q)
    if len(matches)!=1 or re.search(r"[-−]\s*₹?\s*\d",q):
        return None
    digits, unit = matches[0]
    if "," in digits and not re.fullmatch(r"\d{1,3}(?:,\d{2,3})*,\d{3}(?:\.\d+)?",digits):
        return None
    x = Decimal(digits.replace(",",""))*UNITS.get(unit,1)*10**scale
    return int(x) if 0<x<=10**14 and x==int(x) else None


def period(q, today):
    month=today.replace(day=1)
    monday=today-DAY*today.weekday()
    iso=re.findall(r"\d{4}-\d\d-\d\d",q)
    if iso:
        if len(iso)!=2:
            raise ValueError
        return tuple(map(date.fromisoformat,iso))
    if re.search("yesterday|बीता कल|beeta kal",q):
        return today-DAY,today-DAY
    if re.search("today|आज|aaj",q):
        return today,today
    if re.search("financial year|वित्तीय वर्ष|vittiya",q):
        return date(today.year-int(today.month<4),4,1),today
    if re.search("last week|previous week|पिछले हफ्ते|पिछला सप्ताह|pichh?le hafte",q):
        return monday-7*DAY,monday-DAY
    if re.search("this week|इस हफ्ते|इस सप्ताह|iss? hafte|iss? week",q):
        return monday,today
    m=re.search(r"(?:last|past|previous|पिछले|pichh?le) (\d+) (days?|दिन|din|months?|महीने|महीनों|mahine)",q)
    if m:
        n=int(m[1])
        if not 1<=n<=366:
            raise ValueError
        if m[2] in ("day","days","दिन","din"):
            return today-(n-1)*DAY,today
        if n>12:
            raise ValueError
        return advance(month,-n),month-DAY
    m=re.search(r"(\d+) (?:months? ago|महीने पहले|mahine pehle)",q)
    if m:
        if not 1<=int(m[1])<=12:
            raise ValueError
        then=advance(today,-int(m[1]))
        return then,then
    if re.search("last month|previous month|पिछले महीने|पिछला महीना|pichh?le mahine|pichla mahina",q):
        return advance(month,-1),month-DAY
    if re.search("this month|इस महीने|iss? mahine",q):
        return month,today
    return None


def parse(body:Query,a,today):
    q=normalize(body.question)
    hi=bool(re.search("[ऀ-ॿ]",q))
    roman=bool(re.search(r"\b(mera|meri|maine|kitna|kitni|kya|pichh?le|iss|kharch\w*|dikhao|batao|bachat|ka|ki|mein|hai|hua|aaj|roz|karo|aur|mujhe)\b",q))
    lang=body.language or ("hi" if hi else "hinglish" if roman else "en")
    old=body.context
    if old and (old.account_id!=body.account_id or old.revision!=a["revision"]):
        raise HTTPException(409,"Account or ledger changed. Start a new question.")
    follow=bool(old and re.search(r"explain|that|previous 6|exclude refunds|contributed|what about|and last|इसे|समझाओ|samjhao|reduced it|kam kar|next page|in hindi",q))
    if "in hindi" in q or "हिंदी में" in q:
        lang="hi"
    category=body.category or next((k for k,v in CATS.items() if re.search(v,q)),None)
    merchant=body.merchant or next((k for k in MERCHANTS if re.search(r"\b"+re.escape(k.lower())+r"\b",q)),None)
    if category and category not in CATEGORIES:
        raise ValueError
    intent=next((k for k,v in RULES if re.search(v,q)),"spend" if category or merchant else "clarify")
    if re.search("salary|payday|वेतन",q) and re.search("delay|late|देरी",q):
        intent="delay"
    if re.search("net worth|कुल संपत्ति",q):
        intent="wealth"
    if re.search("income|आय|kamai",q) and re.search("spen|expense|खर्च|kharch",q):
        intent="summary"
    if follow:
        category=category or old.category
        merchant=merchant or old.merchant
        if intent in ("clarify","refunds","spend") or old.intent=="compare" and "contributed" in q:
            intent=old.intent
    salary=bool(re.search("since (my )?last salary|वेतन से|salary se",q))
    if salary:
        intent="spend"
    if intent=="purchase" and re.search("how much did|spent|history|last month",q):
        intent="search"
    if intent=="spend" and re.search("why|क्यों|kyun",q):
        intent="compare"
    when=period(q,today)
    if (body.starts is None)!=(body.ends is None):
        raise ValueError
    if body.starts:
        when=(body.starts,body.ends)
    if not when and follow:
        when=old.starts,old.ends
    if not when and intent in ("recurring","reserve","habits"):
        when=today-(55 if intent=="habits" else 89)*DAY,today
    start,end=when or (today.replace(day=1),today)
    if end>today:
        raise ValueError
    pct=re.search(r"(\d{1,3})\s*%",q)
    months=re.search(r"(\d+) (?:months?|महीने|mahine)",q)
    money=amount(re.sub(r"\d+ (?:months?|महीने|mahine)","",q),a["scale"]) if intent in ("purchase","scenario","budget") else None
    if follow and intent==old.intent:
        money=money or old.amount
    if re.search("what is (a |an )?|define |meaning|कैसे काम|क्या है|kya hota|how does",q) and not re.search(r"\b(my|mera|meri|mere)\b|मेर",q):
        intent="education"
    if intent=="forecast" and re.search("overrun|over budget|exceed.*budget",q) and not body.budget_minor:
        intent="clarify"
    if intent=="goals" and months and not 1<=int(months[1])<=24:
        raise ValueError
    if intent in ("purchase","goals","delay","forecast") and when and not follow or intent=="habits" and (start!=today-55*DAY or end!=today):
        intent="clarify"
    if intent=="forecast":
        start=end=today
    if intent=="compare" and "this month" in q and "last 3 months" in q:
        start,end=advance(today.replace(day=1),-2),today
    if re.search(BLOCK,q):
        intent="unsupported"
    elif re.search(r"(?<!beeta )\bkal\b|(?<!बीता )कल\b|other account|दूसरा खाता|all accounts|all banks|last year|last quarter|\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b",q):
        intent="clarify"
    elif (("₹" in q or "inr" in q) and a["currency"]!="INR") or re.search(r"\$|€|£|\busd\b|\beur\b",q):
        intent="clarify"
    elif intent=="forecast" and re.search("weeks|years|tomorrow|next year|quarter|next [0-9]+ months",q):
        intent="clarify"
    elif intent=="forecast" and re.search(r"\d+ (days?|months?|दिन|महीने)",q) and not re.search(r"\b(7|30) (days?|दिन)",q):
        intent="clarify"
    elif intent=="delay" and not (body.payday and body.delay_days and body.salary_minor):
        intent="clarify"
    elif intent=="scenario" and not pct and not months:
        intent="clarify"
    elif intent in ("purchase","scenario") and not (money or pct):
        intent="clarify"
    elif intent=="budget" and not (money or body.budget_minor or follow and old.budget_minor):
        intent="clarify"
    metric=next((v for k,v in [("balance|बैलेंस","balance"),("liquid","liquidity"),("net flow","net")] if re.search(k,q)),old.metric if follow else "spend")
    if intent=="education" and "net worth" in q:
        q="net worth"
    if intent=="scenario" and pct and not follow and not re.search(r"reduce|cut by|कम कर|kam kar|reduc",q):
        intent="clarify"
    if intent=="scenario" and re.search(r"\d+\.\d+\s*%|[-−]\s*\d+\s*%",q):
        intent="clarify"
    if intent=="scenario" and money and not pct and not re.search("monthly|per month|every month|हर महीने|har mahine",q):
        intent="clarify"
    if intent=="spend" and not merchant and re.search(r"\b(at|from) [a-z]",q):
        intent="clarify"
    return Plan(payday=body.payday,delay_days=body.delay_days,salary_minor=body.salary_minor,account_id=body.account_id,starts=start,ends=end,revision=a["revision"],
        intent=intent,language=lang,category=category,merchant=merchant,reference=body.reference or (old.reference if follow else None),
        gross=bool(re.search("exclude refunds|gross|बिना रिफंड",q) or follow and old.gross),
        offset=body.offset,budget_minor=(money if intent=="budget" else None) or body.budget_minor or (old.budget_minor if follow else None),
        amount=money,pct=int(pct[1]) if pct else old.pct if follow else None,
        months=int(months[1]) if months and intent in ("scenario","goals") else old.months if follow else 0,
        horizon=7 if re.search(r"\b7\b|next week|अगले सप्ताह",q) else old.horizon if follow else 30,
        metric=metric,salary=salary or bool(follow and old.salary),
        topic=old.topic if follow and intent==old.intent else "emergency" if intent=="reserve" and re.search("months|महीने|mahine",q) else next((k for k,v in RULES if re.search(v,q)),"privacy" if "privacy" in q else "unknown"))
