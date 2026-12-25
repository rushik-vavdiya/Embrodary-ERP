// Website text for every screen in the menu. Each language: [what it is for, ...steps].
// Words in {braces} are button or menu names, shown in the language of the screen.
const topic = (en, gu) => ({ en: { what: en[0], steps: en.slice(1) }, gu: { what: gu[0], steps: gu.slice(1) } });

export const TOPICS = {
  "/dashboard": topic(
    ["The first screen. It shows how your unit is doing: pieces made, machines running, orders due, profit and money to collect.",
      "Open {Dashboard} in the morning.", "Choose the period at the top: today, this month or your own dates.", "Look at late orders and low stock first and act on them."],
    ["પહેલી સ્ક્રીન. કારખાનું કેવું ચાલે છે તે બતાવે છે: કેટલા પીસ બન્યા, કેટલા મશીન ચાલે છે, કયા ઓર્ડર આપવાના છે, નફો અને લેવાના પૈસા.",
      "સવારે {Dashboard} ખોલો.", "ઉપરથી સમય પસંદ કરો: આજે, આ મહિને કે તમારી તારીખ.", "પહેલા મોડા ઓર્ડર અને ઓછો સ્ટોક જુઓ અને કામ કરો."]),
  "/floor": topic(
    ["All machines on one screen with their status: running, idle, setup or breakdown.",
      "Open {Production floor} to see every machine.", "Click {Change status} when a machine starts or stops.", "Click {QR labels} to print a label for each machine."],
    ["બધા મશીન એક સ્ક્રીન પર તેમની સ્થિતિ સાથે: ચાલુ, ખાલી, સેટઅપ કે બંધ.",
      "બધા મશીન જોવા {Production floor} ખોલો.", "મશીન ચાલુ કે બંધ થાય ત્યારે {Change status} દબાવો.", "દરેક મશીનનું લેબલ છાપવા {QR labels} દબાવો."]),
  "/operator": topic(
    ["A big, easy screen for the machine operator on a phone or tablet.",
      "Tap your machine.", "Click {Start job} to begin.", "Click {Enter production}, add the pieces with + and −, then {Save}.", "Click {Change status} if the machine stops."],
    ["મશીન ઓપરેટર માટે મોબાઇલ કે ટેબ્લેટ પર મોટી અને સહેલી સ્ક્રીન.",
      "તમારું મશીન દબાવો.", "કામ શરૂ કરવા {Start job} દબાવો.", "{Enter production} દબાવો, + અને − થી પીસ લખો, પછી {Save}.", "મશીન બંધ થાય તો {Change status} દબાવો."]),
  "/orders": topic(
    ["Every job a customer gave you, from start to finish.",
      "Click {New order}.", "Choose the customer, due date and priority.", "Click {Add line}, choose the design, type quantity and rate.", "Click {Save}. Open the order any time to see how far it is."],
    ["ગ્રાહકે આપેલું દરેક કામ, શરૂઆતથી અંત સુધી.",
      "{New order} દબાવો.", "ગ્રાહક, આપવાની તારીખ અને પ્રાથમિકતા પસંદ કરો.", "{Add line} દબાવો, ડિઝાઇન પસંદ કરો, સંખ્યા અને ભાવ લખો.", "{Save} દબાવો. કામ ક્યાં પહોંચ્યું તે જોવા ઓર્ડર ખોલો."]),
  "/quotations": topic(
    ["Price offers you give a customer before the order.",
      "Click {New quotation}.", "Choose the customer, add the work and rate, then {Save}.", "Open it, make the {PDF} and click {Mark as sent}.", "If the customer agrees, click {Accepted} and then {Make order}."],
    ["ઓર્ડર પહેલા ગ્રાહકને આપવાનો ભાવ.",
      "{New quotation} દબાવો.", "ગ્રાહક પસંદ કરો, કામ અને ભાવ લખો, પછી {Save}.", "તેને ખોલો, {PDF} બનાવો અને {Mark as sent} દબાવો.", "ગ્રાહક હા પાડે તો {Accepted} અને પછી {Make order} દબાવો."]),
  "/parties": topic(
    ["Your customers, suppliers, job workers and transporters.",
      "Click {Add party}.", "Type the name and choose the type.", "Add phone, city and GSTIN if you have them.", "Click {Save}."],
    ["તમારા ગ્રાહક, સપ્લાયર, જોબ વર્કર અને ટ્રાન્સપોર્ટર.",
      "{Add party} દબાવો.", "નામ લખો અને પ્રકાર પસંદ કરો.", "ફોન, શહેર અને GSTIN હોય તો લખો.", "{Save} દબાવો."]),
  "/rate-cards": topic(
    ["Your fixed prices, so you do not type the rate again each time.",
      "Click {Add rate card}.", "Give a name and choose how you charge: per piece or per 1,000 stitches.", "Type the rate and click {Save}."],
    ["તમારા નક્કી ભાવ, જેથી દર વખતે ભાવ ફરી લખવો ન પડે.",
      "{Add rate card} દબાવો.", "નામ આપો અને ભાવ કેવી રીતે લો છો તે પસંદ કરો: પીસ દીઠ કે 1,000 ટાંકા દીઠ.", "ભાવ લખો અને {Save} દબાવો."]),
  "/designs": topic(
    ["Make and keep embroidery designs, get them approved and download the machine file.",
      "Click {New design}, type a name and {Save}.", "Open the studio and draw, or add a pattern or lettering.", "Click {Approve}, or send the {Customer link} to your customer.", "Use {Export} to get the machine file. Test it on a sample piece first."],
    ["એમ્બ્રોઇડરી ડિઝાઇન બનાવો, સાચવો, મંજૂર કરાવો અને મશીન ફાઇલ ડાઉનલોડ કરો.",
      "{New design} દબાવો, નામ લખો અને {Save}.", "સ્ટુડિયો ખોલો અને દોરો, અથવા પેટર્ન કે અક્ષર ઉમેરો.", "{Approve} દબાવો, અથવા ગ્રાહકને {Customer link} મોકલો.", "મશીન ફાઇલ માટે {Export} વાપરો. પહેલા નમૂના પીસ પર ટેસ્ટ કરો."]),
  "/costing": topic(
    ["Find what one piece costs you before you give a price.",
      "Click {New cost sheet} and give it a name.", "Type pieces, stitches, heads and your sale rate.", "Read the cost per piece and profit on the right.", "Click {Save}."],
    ["ભાવ આપતા પહેલા એક પીસનો ખર્ચ કેટલો થાય તે જાણો.",
      "{New cost sheet} દબાવો અને નામ આપો.", "પીસ, ટાંકા, હેડ અને તમારો વેચાણ ભાવ લખો.", "જમણી બાજુ પીસ દીઠ ખર્ચ અને નફો જુઓ.", "{Save} દબાવો."]),
  "/planning": topic(
    ["Decide which machine does which order, and when.",
      "Drag an order from the waiting list onto a machine, or click {Plan a job}.", "Choose machine, quantity and start time, then {Save}.", "Drag the bar to change the time or machine."],
    ["કયું મશીન કયો ઓર્ડર ક્યારે કરશે તે નક્કી કરો.",
      "બાકી યાદીમાંથી ઓર્ડરને મશીન પર ખેંચો, અથવા {Plan a job} દબાવો.", "મશીન, સંખ્યા અને શરૂ કરવાનો સમય પસંદ કરો, પછી {Save}.", "સમય કે મશીન બદલવા પટ્ટીને ખેંચો."]),
  "/production": topic(
    ["Write down how many pieces were made in each shift.",
      "Click {New entry}.", "Choose date, shift, order, machine and operator.", "Type pieces made and rejects. Add stop time and material used.", "Click {Save}."],
    ["દરેક શિફ્ટમાં કેટલા પીસ બન્યા તે લખો.",
      "{New entry} દબાવો.", "તારીખ, શિફ્ટ, ઓર્ડર, મશીન અને ઓપરેટર પસંદ કરો.", "બનેલા અને ખરાબ પીસ લખો. બંધ રહેવાનો સમય અને વપરાયેલો માલ ઉમેરો.", "{Save} દબાવો."]),
  "/quality": topic(
    ["Check finished pieces before they are sent to the customer.",
      "Find the order waiting for a check and click {Check}.", "Type how many passed, need rework or are rejected.", "Choose the defect type for bad pieces, then {Save}."],
    ["ગ્રાહકને મોકલતા પહેલા તૈયાર પીસ તપાસો.",
      "તપાસ બાકી હોય તે ઓર્ડર પર {Check} દબાવો.", "કેટલા પાસ, ફરી કરવાના કે રદ થયા તે લખો.", "ખરાબ પીસ માટે ખામી પસંદ કરો, પછી {Save}."]),
  "/subcontract": topic(
    ["Work you give to an outside job worker.",
      "Click {Send work out}.", "Choose the job worker, order, quantity and rate, then {Save}.", "When the work comes back, open it and click {Receive work}."],
    ["બહારના જોબ વર્કરને આપેલું કામ.",
      "{Send work out} દબાવો.", "જોબ વર્કર, ઓર્ડર, સંખ્યા અને ભાવ પસંદ કરો, પછી {Save}.", "કામ પાછું આવે ત્યારે તેને ખોલો અને {Receive work} દબાવો."]),
  "/challans": topic(
    ["The paper that goes with goods when you send them.",
      "Click {New challan}.", "Choose the customer and how many pieces to send.", "Add vehicle and transporter, then {Save challan}.", "Open it and click {Print (PDF)}."],
    ["માલ મોકલો ત્યારે સાથે જતો કાગળ.",
      "{New challan} દબાવો.", "ગ્રાહક અને કેટલા પીસ મોકલવા તે પસંદ કરો.", "વાહન અને ટ્રાન્સપોર્ટર લખો, પછી {Save challan}.", "તેને ખોલો અને {Print (PDF)} દબાવો."]),
  "/fabric": topic(
    ["Cloth that a customer gave you for job work. It shows how much is left.",
      "Click {Receive fabric}: customer, order and metres.", "Click {Return fabric} when you send cloth back.", "Look at {Balance by order} to see what remains."],
    ["જોબ વર્ક માટે ગ્રાહકે આપેલું કાપડ. કેટલું બાકી છે તે દેખાય છે.",
      "{Receive fabric} દબાવો: ગ્રાહક, ઓર્ડર અને મીટર.", "કાપડ પાછું મોકલો ત્યારે {Return fabric} દબાવો.", "બાકી કેટલું છે તે {Balance by order} માં જુઓ."]),
  "/machines": topic(
    ["The list of your embroidery machines and their history.",
      "Click {Add machine}.", "Type name, heads and needles. Price is optional.", "Click {Save}. Open a machine to see its history or report a bad head."],
    ["તમારા એમ્બ્રોઇડરી મશીનની યાદી અને તેમનો ઇતિહાસ.",
      "{Add machine} દબાવો.", "નામ, હેડ અને સોય લખો. કિંમત લખવી જરૂરી નથી.", "{Save} દબાવો. ઇતિહાસ જોવા કે ખરાબ હેડ નોંધવા મશીન ખોલો."]),
  "/maintenance": topic(
    ["Service and repair of machines, so they do not stop suddenly.",
      "Click {Plan maintenance}.", "Choose machine, work and due date. You can make it repeat.", "When the work is done, open it and click {Mark as done}."],
    ["મશીનની સર્વિસ અને રિપેરિંગ, જેથી અચાનક બંધ ન પડે.",
      "{Plan maintenance} દબાવો.", "મશીન, કામ અને તારીખ પસંદ કરો. તેને ફરી ફરી આવે તેમ પણ રાખી શકાય.", "કામ પૂરું થાય ત્યારે ખોલો અને {Mark as done} દબાવો."]),
  "/inventory": topic(
    ["Thread, fabric, needles and other material you keep.",
      "Click {Add item}.", "Type name, unit and minimum stock, then {Save}.", "When stock goes below the minimum, the system warns you."],
    ["તમે રાખો છો તે દોરા, કાપડ, સોય અને બીજો માલ.",
      "{Add item} દબાવો.", "નામ, એકમ અને ઓછામાં ઓછો સ્ટોક લખો, પછી {Save}.", "સ્ટોક તેનાથી ઓછો થાય ત્યારે સિસ્ટમ ચેતવે છે."]),
  "/movements": topic(
    ["Every time stock comes in or goes out.",
      "Click {Move stock}.", "Choose opening, issue, return, transfer or correction.", "Choose item and quantity, then {Save}."],
    ["સ્ટોક ક્યારે આવ્યો અને ક્યારે ગયો તેની દરેક નોંધ.",
      "{Move stock} દબાવો.", "શરૂઆતનો સ્ટોક, આપ્યો, પાછો, ટ્રાન્સફર કે સુધારો પસંદ કરો.", "વસ્તુ અને સંખ્યા પસંદ કરો, પછી {Save}."]),
  "/purchases": topic(
    ["Orders you give to your supplier to buy material.",
      "Click {New purchase order}.", "Choose supplier, items, quantity and rate, then {Save}.", "When goods arrive, open it and click {Receive goods}. Stock goes up and a bill is made."],
    ["માલ ખરીદવા સપ્લાયરને આપેલો ઓર્ડર.",
      "{New purchase order} દબાવો.", "સપ્લાયર, વસ્તુ, સંખ્યા અને ભાવ પસંદ કરો, પછી {Save}.", "માલ આવે ત્યારે ખોલો અને {Receive goods} દબાવો. સ્ટોક વધશે અને બિલ બનશે."]),
  "/warehouses": topic(
    ["The places where you keep stock.",
      "Click {Add warehouse}.", "Type the name and address, then {Save}.", "Use {Stock movements} to move goods between them."],
    ["માલ રાખવાની જગ્યાઓ (ગોડાઉન).",
      "{Add warehouse} દબાવો.", "નામ અને સરનામું લખો, પછી {Save}.", "એકમાંથી બીજામાં માલ લઈ જવા {Stock movements} વાપરો."]),
  "/invoices": topic(
    ["Your sales bills with GST.",
      "Click {New invoice}, or {Make invoice} on an order.", "Check the lines and tax, then save it as a draft.", "Open it and click {Post} to make it final.", "Click {PDF} to print or send it."],
    ["GST સાથે તમારા વેચાણ બિલ.",
      "{New invoice} દબાવો, અથવા ઓર્ડર પર {Make invoice}.", "લાઇન અને ટેક્સ તપાસો, પછી ડ્રાફ્ટ સાચવો.", "તેને ખોલો અને પાકું કરવા {Post} દબાવો.", "છાપવા કે મોકલવા {PDF} દબાવો."]),
  "/bills": topic(
    ["Money you have to pay to suppliers and job workers.",
      "Bills come by themselves from received goods and received work.", "Open a bill to see the amount and due date.", "Click {Record payment} when you pay."],
    ["સપ્લાયર અને જોબ વર્કરને ચૂકવવાના પૈસા.",
      "માલ કે કામ મળે ત્યારે બિલ પોતે બને છે.", "રકમ અને તારીખ જોવા બિલ ખોલો.", "પૈસા આપો ત્યારે {Record payment} દબાવો."]),
  "/payments": topic(
    ["Money received from customers and money paid out.",
      "Click {Record payment}.", "Choose received or paid, the party and the amount.", "Choose cash, UPI, bank, cheque or card, then {Save}."],
    ["ગ્રાહક પાસેથી મળેલા અને તમે ચૂકવેલા પૈસા.",
      "{Record payment} દબાવો.", "મળ્યા કે ચૂકવ્યા, પાર્ટી અને રકમ પસંદ કરો.", "રોકડ, UPI, બેંક, ચેક કે કાર્ડ પસંદ કરો, પછી {Save}."]),
  "/dues": topic(
    ["Who owes you money, whom you owe, and for how long.",
      "Open {To receive} to see customers who have not paid.", "Click {Remind} to write a reminder.", "Copy the message and send it yourself on WhatsApp."],
    ["કોની પાસેથી પૈસા લેવાના, કોને આપવાના અને કેટલા દિવસથી.",
      "પૈસા ન આપ્યા હોય તે ગ્રાહક જોવા {To receive} ખોલો.", "યાદ કરાવવા {Remind} દબાવો.", "મેસેજ કોપી કરો અને WhatsApp પર જાતે મોકલો."]),
  "/expenses": topic(
    ["Other spending: rent, power, repair, tea, machine purchase.",
      "Click {Add expense}.", "Choose the type and category, type the amount.", "Choose where it was paid from, then {Save}."],
    ["બીજા ખર્ચ: ભાડું, વીજળી, રિપેરિંગ, ચા, મશીન ખરીદી.",
      "{Add expense} દબાવો.", "પ્રકાર અને વર્ગ પસંદ કરો, રકમ લખો.", "પૈસા ક્યાંથી આપ્યા તે પસંદ કરો, પછી {Save}."]),
  "/loans": topic(
    ["Loans you took and their monthly EMI.",
      "Click {Add loan}.", "Type lender, amount, interest, months and start date, then {Save}.", "Click {Pay next EMI} when you pay."],
    ["તમે લીધેલી લોન અને તેના માસિક હપ્તા.",
      "{Add loan} દબાવો.", "કોની પાસેથી, રકમ, વ્યાજ, મહિના અને તારીખ લખો, પછી {Save}.", "હપ્તો ભરો ત્યારે {Pay next EMI} દબાવો."]),
  "/accounts": topic(
    ["Cash and bank balance, day book and profit or loss.",
      "See the balance of each account.", "Click {New entry} to move money between cash and bank.", "Open {Profit and loss} to see if you earned or lost."],
    ["રોકડ અને બેંક બેલેન્સ, રોજમેળ અને નફો-નુકસાન.",
      "દરેક ખાતાનું બેલેન્સ જુઓ.", "રોકડ અને બેંક વચ્ચે પૈસા ફેરવવા {New entry} દબાવો.", "કમાણી થઈ કે નુકસાન તે જોવા {Profit and loss} ખોલો."]),
  "/employees": topic(
    ["Your workers, their pay type and documents.",
      "Click {Add employee}.", "Type name, choose wage type and rate, shift and machine.", "Click {Save}. Open the worker to add ID documents."],
    ["તમારા કારીગર, તેમનો પગાર પ્રકાર અને દસ્તાવેજ.",
      "{Add employee} દબાવો.", "નામ લખો, પગારનો પ્રકાર અને દર, શિફ્ટ અને મશીન પસંદ કરો.", "{Save} દબાવો. ઓળખપત્ર ઉમેરવા કારીગરને ખોલો."]),
  "/attendance": topic(
    ["Who came to work each day.",
      "Open {Mark a day}.", "Mark absent or half-day people first.", "Click {Mark the rest present}, then {Save attendance}."],
    ["રોજ કોણ કામ પર આવ્યું.",
      "{Mark a day} ખોલો.", "પહેલા ગેરહાજર કે અડધા દિવસવાળા માર્ક કરો.", "{Mark the rest present} દબાવો, પછી {Save attendance}."]),
  "/leave": topic(
    ["Leave asked by workers.",
      "Click {Add leave request}.", "Choose the worker, dates and reason, then {Save}.", "Click {Approve} or {Reject} in its row."],
    ["કારીગરોએ માગેલી રજા.",
      "{Add leave request} દબાવો.", "કારીગર, તારીખ અને કારણ પસંદ કરો, પછી {Save}.", "તેની લાઇનમાં {Approve} કે {Reject} દબાવો."]),
  "/advances": topic(
    ["Money given to a worker before salary day.",
      "Click {Give advance}.", "Choose the worker, amount and date, then {Save}.", "It can be cut from the salary later."],
    ["પગાર પહેલા કારીગરને આપેલો ઉપાડ.",
      "{Give advance} દબાવો.", "કારીગર, રકમ અને તારીખ પસંદ કરો, પછી {Save}.", "પછી પગારમાંથી કાપી શકાય છે."]),
  "/payroll": topic(
    ["Work out and pay monthly salary.",
      "Click {Run a month} and {Work out salaries}.", "Check each row and add bonus or deductions.", "Click {Post salary}, then {Pay}.", "Print the {Payslip (PDF)}."],
    ["મહિનાનો પગાર ગણો અને ચૂકવો.",
      "{Run a month} અને {Work out salaries} દબાવો.", "દરેકનો હિસાબ તપાસો, બોનસ કે કપાત ઉમેરો.", "{Post salary} અને પછી {Pay} દબાવો.", "{Payslip (PDF)} છાપો."]),
  "/reports": topic(
    ["Ready reports about production, orders, profit, GST and stock.",
      "Choose a report.", "Choose the dates.", "Download it with {Excel}, {PDF} or {CSV}."],
    ["પ્રોડક્શન, ઓર્ડર, નફો, GST અને સ્ટોકના તૈયાર રિપોર્ટ.",
      "રિપોર્ટ પસંદ કરો.", "તારીખ પસંદ કરો.", "{Excel}, {PDF} કે {CSV} થી ડાઉનલોડ કરો."]),
  "/activity": topic(
    ["Shows who changed what, and when.",
      "Open {Activity log}.", "Search or filter to find a change.", "Open a row to see the old and new values."],
    ["કોણે શું અને ક્યારે બદલ્યું તે બતાવે છે.",
      "{Activity log} ખોલો.", "ફેરફાર શોધવા સર્ચ કે ફિલ્ટર વાપરો.", "જૂની અને નવી કિંમત જોવા લાઇન ખોલો."]),
  "/settings": topic(
    ["Set up your business once: details, users, GST, shifts, lists and backup.",
      "Start with {Business} and {Finance and GST}.", "Add staff logins in {Users}.", "Take a {Backup and restore} download every week."],
    ["ધંધાની વિગત એક વાર ગોઠવો: માહિતી, યુઝર, GST, શિફ્ટ, યાદી અને બેકઅપ.",
      "પહેલા {Business} અને {Finance and GST} ભરો.", "{Users} માં સ્ટાફના લોગિન બનાવો.", "દર અઠવાડિયે {Backup and restore} થી બેકઅપ ડાઉનલોડ કરો."]),
};

export const slug = (path) => path.slice(1);

// One line about each menu group: [English, Gujarati]
export const GROUPS = {
  Overview: ["See the whole unit at a glance, and give operators a simple screen.", "આખું કારખાનું એક નજરે જુઓ, અને ઓપરેટરને સહેલી સ્ક્રીન આપો."],
  Sales: ["Customers, prices, quotations and orders.", "ગ્રાહક, ભાવ, ક્વોટેશન અને ઓર્ડર."],
  Design: ["Make embroidery designs and know what each piece costs.", "એમ્બ્રોઇડરી ડિઝાઇન બનાવો અને દરેક પીસનો ખર્ચ જાણો."],
  Production: ["Plan machines, record pieces, check quality and send goods.", "મશીનનું પ્લાનિંગ, પીસની નોંધ, ક્વોલિટી તપાસ અને માલ મોકલવો."],
  Machines: ["Keep every machine working and serviced on time.", "દરેક મશીન ચાલુ રાખો અને સમયસર સર્વિસ કરો."],
  Stock: ["Thread, fabric and other material: buy, store and use.", "દોરા, કાપડ અને બીજો માલ: ખરીદો, રાખો અને વાપરો."],
  Money: ["Bills, payments, dues, expenses, loans and profit.", "બિલ, પેમેન્ટ, ઉઘરાણી, ખર્ચ, લોન અને નફો."],
  People: ["Workers, attendance, leave, advances and salary.", "કારીગર, હાજરી, રજા, ઉપાડ અને પગાર."],
  Office: ["Reports, who changed what, and all settings.", "રિપોર્ટ, કોણે શું બદલ્યું, અને બધા સેટિંગ."],
};

export const TEXT = {
  en: {
    home: "Home", features: "Features", howNav: "How it works", dashboard: "My pages",
    heroTitle: "Run your embroidery unit from one place", heroText: "Orders, machines, designs, stock, bills, salary and profit. Simple screens in English, Gujarati and Hindi.", see: "See all features",
    manage: "Everything you manage", manageText: "Choose any part to read what it does and how to use it.",
    flow: "How work flows", flowText: "You type things once. Each step fills in the next one.", support: "Around this, keep your {Parties}, {Machines}, {Inventory} and {Employees} up to date.",
    who: "Who uses it",
    roles: [["Owner", "Sees profit, money to collect and how every machine is doing."], ["Manager", "Takes orders, plans machines and follows late work."], ["Operator", "Enters pieces on a phone or tablet near the machine."], ["Designer", "Makes designs and gets them approved by the customer."], ["Accountant", "Makes GST bills, records payments and pays salary."]],
    faq: "Common questions",
    questions: [["Does it work on a phone?", "Yes. It works on a phone, tablet and computer."], ["Which machine files can I download?", "DST, EXP, DSB, JEF and PES. Always test a sample piece on your machine first."], ["Does it send WhatsApp messages?", "It writes the message. You copy it and send it yourself."], ["Can my staff see my profit?", "You decide what each role can see and do."]],
    ready: "Ready to start?", readyText: "Register your business and add your first machine and order.",
    what: "What is it for?", how: "How to use it", prev: "Previous", next: "Next", none: "This page was not found.", all: "All features",
    howTitle: "How the system works", howText: "Follow one job from the design to the money.",
  },
  gu: {
    home: "હોમ", features: "સુવિધાઓ", howNav: "કેવી રીતે કામ કરે", dashboard: "મારા પેજ",
    heroTitle: "તમારું એમ્બ્રોઇડરી કારખાનું એક જ જગ્યાએથી ચલાવો", heroText: "ઓર્ડર, મશીન, ડિઝાઇન, સ્ટોક, બિલ, પગાર અને નફો. અંગ્રેજી, ગુજરાતી અને હિન્દીમાં સહેલી સ્ક્રીન.", see: "બધી સુવિધાઓ જુઓ",
    manage: "તમે શું શું સંભાળી શકો", manageText: "કોઈ પણ ભાગ પસંદ કરો અને જાણો કે તે શું કરે છે અને કેવી રીતે વાપરવો.",
    flow: "કામ કેવી રીતે આગળ વધે છે", flowText: "માહિતી એક જ વાર લખો. દરેક પગલું આગળનું પગલું ભરે છે.", support: "સાથે સાથે {Parties}, {Machines}, {Inventory} અને {Employees} ની માહિતી સાચી રાખો.",
    who: "કોણ વાપરે",
    roles: [["માલિક", "નફો, લેવાના પૈસા અને દરેક મશીનનું કામ જુએ."], ["મેનેજર", "ઓર્ડર લે, મશીનનું પ્લાનિંગ કરે અને મોડા કામ પર ધ્યાન રાખે."], ["ઓપરેટર", "મશીન પાસે મોબાઇલ કે ટેબ્લેટથી પીસ લખે."], ["ડિઝાઇનર", "ડિઝાઇન બનાવે અને ગ્રાહક પાસે મંજૂર કરાવે."], ["એકાઉન્ટન્ટ", "GST બિલ બનાવે, પેમેન્ટ લખે અને પગાર ચૂકવે."]],
    faq: "સામાન્ય પ્રશ્નો",
    questions: [["શું મોબાઇલ પર ચાલે?", "હા. મોબાઇલ, ટેબ્લેટ અને કમ્પ્યુટર પર ચાલે છે."], ["કઈ મશીન ફાઇલ ડાઉનલોડ થાય?", "DST, EXP, DSB, JEF અને PES. હંમેશા પહેલા મશીન પર નમૂના પીસ ટેસ્ટ કરો."], ["શું WhatsApp મેસેજ પોતે મોકલે?", "મેસેજ લખી આપે છે. તમારે કોપી કરીને મોકલવાનો."], ["શું સ્ટાફ મારો નફો જોઈ શકે?", "કયો રોલ શું જોઈ અને કરી શકે તે તમે નક્કી કરો."]],
    ready: "શરૂ કરવા તૈયાર છો?", readyText: "તમારો ધંધો રજિસ્ટર કરો અને પહેલું મશીન અને ઓર્ડર ઉમેરો.",
    what: "આ શા માટે છે?", how: "કેવી રીતે વાપરવું", prev: "પાછળ", next: "આગળ", none: "આ પેજ મળ્યું નહીં.", all: "બધી સુવિધાઓ",
    howTitle: "સિસ્ટમ કેવી રીતે કામ કરે છે", howText: "એક કામને ડિઝાઇનથી પૈસા સુધી જુઓ.",
  },
};

export const FLOW = ["/designs", "/quotations", "/orders", "/planning", "/production", "/quality", "/challans", "/invoices", "/payments"];

// Words of the screen pages
Object.assign(TEXT.en, {
  fill: "What you fill in", must: "Boxes marked * must be filled.", first: "Keep ready first", then: "After this", nothing: "Nothing. You can start here.",
  seeList: "See my list", stepsTitle: "How it works", give: "What you enter", get: "What information you get", benefit: "Why use it (benefit)", when: "When to use it", where: "Where to find it (menu)", goes: "Where your information goes", adds: "Can add", changes: "Can change", sees: "Can also see", seeOnly: "Can see", byDefault: "The owner can change this in Settings.", good: "Good to know", addHere: "Add it here", loginText: "Log in to add your own. Your records are private.",
  saved: "Saved. You can add one more.", noPerm: "Your role cannot add here. Ask the owner.", openFull: "This one opens on its own page.",
  facts: [["{n} steps", "from start to finish"], ["One save", "shows everywhere in your system"], ["Private", "only people you allow can see it"], ["Any device", "phone, tablet or computer"]],
});
Object.assign(TEXT.gu, {
  fill: "તમારે શું ભરવાનું", must: "* વાળા ખાના ભરવા જરૂરી છે.", first: "પહેલા આ તૈયાર રાખો", then: "આના પછી", nothing: "કંઈ નહીં. અહીંથી શરૂ કરી શકો.",
  seeList: "મારી યાદી જુઓ", stepsTitle: "કેવી રીતે કામ કરે છે", give: "તમે શું માહિતી આપો", get: "તમને શું માહિતી મળે", benefit: "શા માટે (ફાયદો)", when: "ક્યારે વાપરવું", where: "ક્યાં મળશે (મેનુ)", goes: "તમારી માહિતી ક્યાં જાય", adds: "ઉમેરી શકે", changes: "બદલી શકે", sees: "જોઈ પણ શકે", seeOnly: "જોઈ શકે", byDefault: "માલિક Settings માં આ બદલી શકે.", good: "જાણવા જેવું", addHere: "અહીં ઉમેરો", loginText: "તમારું ઉમેરવા લોગ ઇન કરો. તમારી માહિતી ખાનગી રહે છે.",
  saved: "સાચવ્યું. હજી એક ઉમેરી શકો.", noPerm: "તમારા રોલને અહીં ઉમેરવાની પરવાનગી નથી. માલિકને પૂછો.", openFull: "આ તેના પોતાના પેજ પર ખૂલે છે.",
  facts: [["{n} પગલાં", "શરૂઆતથી અંત સુધી"], ["એક વાર સેવ", "આખી સિસ્ટમમાં દેખાય"], ["ખાનગી", "તમે છૂટ આપો તે જ જુએ"], ["કોઈ પણ સાધન", "મોબાઇલ, ટેબ્લેટ કે કમ્પ્યુટર"]],
});
