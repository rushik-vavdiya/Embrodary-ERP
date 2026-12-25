// More about every screen, shown under the steps: why, when, what you type in, what you get back and where it goes.
// Each language: [you give, you get, benefit, when to use, where it goes]. Say only what the system really does.
const about = (en, gu) => ({ en: { give: en[0], get: en[1], benefit: en[2], when: en[3], goes: en[4] }, gu: { give: gu[0], get: gu[1], benefit: gu[2], when: gu[3], goes: gu[4] } });

export const DETAILS = {
  "/dashboard": about(
    ["Nothing. It is built from the entries made on the other screens.", "Pieces made, machines running, orders due, low stock, profit and money to collect.", "You know the state of the unit in one look, without asking anyone.", "Every morning, and before taking a new order.", "The figures come from orders, production, stock and bills."],
    ["કંઈ નહીં. બીજા પેજ પર થયેલી નોંધમાંથી પોતે બને છે.", "બનેલા પીસ, ચાલુ મશીન, આપવાના ઓર્ડર, ઓછો સ્ટોક, નફો અને લેવાના પૈસા.", "કોઈને પૂછ્યા વગર એક નજરે આખા કારખાનાની ખબર પડે.", "રોજ સવારે, અને નવો ઓર્ડર લેતા પહેલા.", "આંકડા ઓર્ડર, પ્રોડક્શન, સ્ટોક અને બિલમાંથી આવે છે."]),
  "/floor": about(
    ["The status of each machine, and the reason when it stops.", "Which machine is running, idle, in setup or broken down, and since when.", "A stopped machine is seen at once, so you lose less time.", "During the whole shift, and whenever a machine stops.", "Each change is kept in the machine's status history and in the downtime report."],
    ["દરેક મશીનની સ્થિતિ, અને બંધ થાય ત્યારે તેનું કારણ.", "કયું મશીન ચાલુ, ખાલી, સેટઅપમાં કે બંધ છે, અને ક્યારથી.", "બંધ મશીન તરત દેખાય, એટલે સમય ઓછો બગડે.", "આખી શિફ્ટ દરમિયાન, અને મશીન બંધ થાય ત્યારે.", "દરેક ફેરફાર મશીનના ઇતિહાસમાં અને બંધ સમયના રિપોર્ટમાં રહે છે."]),
  "/operator": about(
    ["Job started, pieces made, rejects and machine stops.", "The operator sees their own jobs and entries. The office sees the pieces at once.", "No paper slips, and no typing the same figures again at night.", "During the shift, at the machine.", "Pieces go to Production entries, the order's progress and the machine's totals."],
    ["કામ શરૂ કર્યું, બનેલા પીસ, ખરાબ પીસ અને મશીન બંધ થયું તે.", "કારીગરને પોતાનું કામ અને નોંધ દેખાય. ઓફિસને પીસ તરત દેખાય.", "કાગળની ચિઠ્ઠી નહીં, અને રાત્રે એ જ આંકડા ફરી લખવા ન પડે.", "શિફ્ટ ચાલુ હોય ત્યારે, મશીન પાસે.", "પીસ પ્રોડક્શન નોંધ, ઓર્ડરની પ્રગતિ અને મશીનના હિસાબમાં જાય છે."]),
  "/orders": about(
    ["Customer, design, quantity, rate, due date and priority.", "How many pieces are made, checked and sent, how many are left, and the order value.", "You can tell the customer the exact position and catch late orders early.", "As soon as the customer confirms the work.", "Planning, production, quality, challans and invoices all use this order."],
    ["ગ્રાહક, ડિઝાઇન, સંખ્યા, ભાવ, આપવાની તારીખ અને પ્રાથમિકતા.", "કેટલા પીસ બન્યા, તપાસાયા અને મોકલાયા, કેટલા બાકી, અને ઓર્ડરની રકમ.", "ગ્રાહકને સાચો જવાબ આપી શકો અને મોડા ઓર્ડર વહેલા પકડાય.", "ગ્રાહક કામ પાકું કરે કે તરત.", "પ્લાનિંગ, પ્રોડક્શન, ક્વોલિટી, ચલણ અને બિલ આ ઓર્ડર વાપરે છે."]),
  "/quotations": about(
    ["Customer, the work, quantity and rate.", "A PDF to send, and whether the customer accepted it.", "An accepted quotation becomes an order without typing it again.", "When a customer asks for a price.", "An accepted quotation goes to Orders."],
    ["ગ્રાહક, કામ, સંખ્યા અને ભાવ.", "મોકલવા માટે PDF, અને ગ્રાહકે હા પાડી કે નહીં.", "મંજૂર ક્વોટેશન ફરી લખ્યા વગર ઓર્ડર બની જાય.", "ગ્રાહક ભાવ પૂછે ત્યારે.", "મંજૂર ક્વોટેશન ઓર્ડરમાં જાય છે."]),
  "/parties": about(
    ["Name, type, phone, city and GSTIN.", "Each party's orders, bills, payments and balance on one page.", "Type a party once and choose it everywhere.", "Before the first order, purchase or bill of a new party.", "You choose the party in quotations, orders, purchases, challans, bills and payments."],
    ["નામ, પ્રકાર, ફોન, શહેર અને GSTIN.", "દરેક પાર્ટીના ઓર્ડર, બિલ, પેમેન્ટ અને બાકી રકમ એક પેજ પર.", "પાર્ટી એક વાર લખો, પછી બધે પસંદ કરો.", "નવી પાર્ટીના પહેલા ઓર્ડર, ખરીદી કે બિલ પહેલા.", "ક્વોટેશન, ઓર્ડર, ખરીદી, ચલણ, બિલ અને પેમેન્ટમાં પાર્ટી પસંદ થાય છે."]),
  "/rate-cards": about(
    ["Name, how you charge and the rate.", "The rate fills itself when you choose the card in a quotation or order.", "Fewer pricing mistakes, and the same rate from every staff member.", "When you fix a rate with a customer, and when the rate changes.", "You choose the card in quotations and orders."],
    ["નામ, ભાવ કેવી રીતે લો છો અને ભાવ.", "ક્વોટેશન કે ઓર્ડરમાં કાર્ડ પસંદ કરો એટલે ભાવ પોતે ભરાય.", "ભાવમાં ભૂલ ઓછી, અને બધા સ્ટાફ એક જ ભાવ આપે.", "ગ્રાહક સાથે ભાવ નક્કી કરો ત્યારે, અને ભાવ બદલાય ત્યારે.", "ક્વોટેશન અને ઓર્ડરમાં કાર્ડ પસંદ થાય છે."]),
  "/designs": about(
    ["Design name, customer and the drawing, pattern or lettering.", "Stitch count, a preview, the customer's approval and the machine file.", "Old designs are found quickly, and their stitch count fills into the order.", "When new work needs a design, before production starts.", "The design is chosen in the order, and its stitch count goes with it."],
    ["ડિઝાઇનનું નામ, ગ્રાહક અને ડ્રોઇંગ, પેટર્ન કે અક્ષર.", "ટાંકાની સંખ્યા, પ્રિવ્યૂ, ગ્રાહકની મંજૂરી અને મશીન ફાઇલ.", "જૂની ડિઝાઇન તરત મળે, અને ટાંકાની સંખ્યા ઓર્ડરમાં પોતે ભરાય.", "નવા કામ માટે ડિઝાઇન જોઈએ ત્યારે, પ્રોડક્શન પહેલા.", "ઓર્ડરમાં ડિઝાઇન પસંદ થાય છે, અને ટાંકાની સંખ્યા સાથે જાય છે."]),
  "/costing": about(
    ["Pieces, stitches, heads and your sale rate.", "Cost per piece, and profit or loss on each piece.", "You do not take work at a loss.", "Before you tell the customer a price.", "Saved cost sheets stay here to compare and use when you quote."],
    ["પીસ, ટાંકા, હેડ અને તમારો વેચાણ ભાવ.", "પીસ દીઠ ખર્ચ, અને દરેક પીસ પર નફો કે નુકસાન.", "ખોટમાં કામ લેવાઈ ન જાય.", "ગ્રાહકને ભાવ કહેતા પહેલા.", "સાચવેલી ગણતરી અહીં રહે છે, ભાવ આપતી વખતે જોઈ શકાય."]),
  "/planning": about(
    ["Order, machine, quantity and start time.", "Which machine has which work and until when, and which orders are still waiting.", "Machines do not sit idle, and you can see if a due date is possible.", "When an order is confirmed, and at the start of each day.", "The planned job is seen on the operator screen of that machine."],
    ["ઓર્ડર, મશીન, સંખ્યા અને શરૂ કરવાનો સમય.", "કયા મશીન પર કયું કામ ક્યાં સુધી છે, અને કયા ઓર્ડર હજી બાકી છે.", "મશીન ખાલી ન રહે, અને તારીખે માલ અપાશે કે નહીં તે દેખાય.", "ઓર્ડર પાકો થાય ત્યારે, અને રોજ દિવસની શરૂઆતમાં.", "પ્લાન કરેલું કામ તે મશીનની ઓપરેટર સ્ક્રીન પર દેખાય છે."]),
  "/production": about(
    ["Date, shift, order, machine, karigar, pieces made, rejects, stop time and material used.", "Which karigar ran which machine and how many pieces they made. You can filter by machine or karigar.", "Order progress, stock and machine totals update by themselves, and piece-rate salary uses these figures.", "At the end of each shift.", "Order progress, machine page, karigar page, stock, salary and reports."],
    ["તારીખ, શિફ્ટ, ઓર્ડર, મશીન, કારીગર, બનેલા પીસ, ખરાબ પીસ, બંધ સમય અને વપરાયેલો માલ.", "કયા કારીગરે કયું મશીન ચલાવ્યું અને કેટલા પીસ કાઢ્યા. મશીન કે કારીગર પ્રમાણે ફિલ્ટર કરી શકો.", "ઓર્ડરની પ્રગતિ, સ્ટોક અને મશીનનો હિસાબ પોતે બદલાય, અને પીસ પ્રમાણે પગાર આ આંકડાથી ગણાય.", "દરેક શિફ્ટ પૂરી થાય ત્યારે.", "ઓર્ડરની પ્રગતિ, મશીન પેજ, કારીગર પેજ, સ્ટોક, પગાર અને રિપોર્ટમાં."]),
  "/quality": about(
    ["Pieces passed, for rework and rejected, with the defect type.", "Which defects happen most, on which order and machine.", "Bad pieces are stopped before they reach the customer.", "When pieces are made, before they are sent.", "Passed pieces can go on a challan. Rework goes back to production."],
    ["પાસ, ફરી કરવાના અને રદ પીસ, ખામીના પ્રકાર સાથે.", "કઈ ખામી વધુ થાય છે, કયા ઓર્ડર અને મશીન પર.", "ખરાબ પીસ ગ્રાહક સુધી પહોંચતા પહેલા અટકે.", "પીસ બને પછી, મોકલતા પહેલા.", "પાસ પીસ ચલણમાં જાય છે. ફરી કરવાના પીસ પાછા પ્રોડક્શનમાં જાય છે."]),
  "/subcontract": about(
    ["Job worker, order, quantity, rate and due date.", "How many pieces were sent, came back, were rejected and are still out.", "Nothing is forgotten outside, and the job worker's bill is made from what came back.", "When your machines are full or the work is not done in your unit.", "The order's progress and the job worker's bill."],
    ["જોબ વર્કર, ઓર્ડર, સંખ્યા, ભાવ અને પાછું આપવાની તારીખ.", "કેટલા પીસ મોકલ્યા, પાછા આવ્યા, રદ થયા અને હજી બહાર છે.", "બહાર આપેલો માલ ભુલાય નહીં, અને પાછા આવેલા માલ પરથી બિલ બને.", "તમારા મશીન ભરેલા હોય કે કામ તમારે ત્યાં ન થતું હોય ત્યારે.", "ઓર્ડરની પ્રગતિ અને જોબ વર્કરના બિલમાં."]),
  "/challans": about(
    ["Customer, pieces to send, vehicle and transporter.", "A printed challan, and a list of what was sent and what is not yet billed.", "You have proof of delivery and no delivery is left without a bill.", "Each time goods leave your unit.", "The order's delivered count, and the invoice made later."],
    ["ગ્રાહક, મોકલવાના પીસ, વાહન અને ટ્રાન્સપોર્ટર.", "છાપેલું ચલણ, અને શું મોકલ્યું તથા કોનું બિલ બાકી છે તેની યાદી.", "માલ આપ્યાનો પુરાવો રહે અને કોઈ ડિલિવરીનું બિલ રહી ન જાય.", "દર વખતે માલ બહાર જાય ત્યારે.", "ઓર્ડરની ડિલિવરી સંખ્યામાં, અને પછી બનતા બિલમાં."]),
  "/fabric": about(
    ["Customer, order and metres received or returned.", "Metres received, used, damaged, returned and still with you.", "No argument with the customer about their cloth.", "When the customer's cloth comes in or goes back.", "Production entries take used and damaged metres from this balance."],
    ["ગ્રાહક, ઓર્ડર અને મળેલા કે પાછા આપેલા મીટર.", "કેટલા મીટર આવ્યા, વપરાયા, બગડ્યા, પાછા ગયા અને તમારી પાસે બાકી છે.", "કાપડ બાબતે ગ્રાહક સાથે તકરાર ન થાય.", "ગ્રાહકનું કાપડ આવે કે પાછું જાય ત્યારે.", "પ્રોડક્શનમાં વપરાયેલા અને બગડેલા મીટર આ બાકીમાંથી કપાય છે."]),
  "/machines": about(
    ["Machine name, heads, needles, speed, price and the usual karigar for each shift.", "Which karigar usually handles the machine, pieces and stitches in the last 30 days, efficiency, stop reasons, bad heads and service history.", "You see which machine earns well and which one stands idle or needs repair.", "When you buy a machine, and when its karigar or details change.", "You choose the machine in planning, production entries and maintenance."],
    ["મશીનનું નામ, હેડ, સોય, સ્પીડ, કિંમત અને દરેક શિફ્ટનો કારીગર.", "કયો કારીગર આ મશીન સંભાળે છે, છેલ્લા 30 દિવસમાં કેટલા પીસ અને ટાંકા, કાર્યક્ષમતા, બંધ રહેવાનાં કારણ, ખરાબ હેડ અને સર્વિસનો ઇતિહાસ.", "કયું મશીન સારું કમાય છે અને કયું ખાલી રહે છે કે રિપેર માગે છે તે દેખાય.", "નવું મશીન લો ત્યારે, અને કારીગર કે વિગત બદલાય ત્યારે.", "પ્લાનિંગ, પ્રોડક્શન નોંધ અને મેન્ટેનન્સમાં મશીન પસંદ થાય છે."]),
  "/maintenance": about(
    ["Machine, work, due date, and later the cost and parts used.", "Which service is due, and what was done on each machine before.", "Fewer sudden breakdowns, and you know what each machine costs to repair.", "When a service is due or a machine breaks down.", "The machine's page, spare part stock and expenses."],
    ["મશીન, કામ, તારીખ, અને પછી ખર્ચ તથા વપરાયેલા પાર્ટ.", "કઈ સર્વિસ બાકી છે, અને દરેક મશીન પર પહેલા શું કામ થયું.", "અચાનક બંધ ઓછું પડે, અને દરેક મશીનનો રિપેર ખર્ચ ખબર પડે.", "સર્વિસનો સમય થાય કે મશીન બગડે ત્યારે.", "મશીન પેજ, પાર્ટના સ્ટોક અને ખર્ચમાં."]),
  "/inventory": about(
    ["Item name, unit, shade, supplier and minimum stock.", "How much is in stock and which items are running low.", "Work does not stop for want of thread or needles.", "When you start using a new material.", "You choose the item in purchases, stock movements and production."],
    ["વસ્તુનું નામ, એકમ, શેડ, સપ્લાયર અને ઓછામાં ઓછો સ્ટોક.", "કેટલો સ્ટોક છે અને કઈ વસ્તુ ખૂટવા આવી છે.", "દોરા કે સોય વગર કામ અટકે નહીં.", "નવો માલ વાપરવાનું શરૂ કરો ત્યારે.", "ખરીદી, સ્ટોક હેરફેર અને પ્રોડક્શનમાં વસ્તુ પસંદ થાય છે."]),
  "/movements": about(
    ["Kind of movement, item, quantity, godown and order.", "When each item came or went, and for which order.", "Waste and missing material can be traced.", "Each time material is given out, returned or moved.", "The stock balance, and the cost of the order it was given to."],
    ["હેરફેરનો પ્રકાર, વસ્તુ, સંખ્યા, ગોડાઉન અને ઓર્ડર.", "દરેક વસ્તુ ક્યારે આવી કે ગઈ, અને કયા ઓર્ડર માટે.", "બગાડ અને ખૂટતો માલ શોધી શકાય.", "દર વખતે માલ આપો, પાછો લો કે ખસેડો ત્યારે.", "સ્ટોક બાકીમાં, અને જે ઓર્ડરને આપ્યો તેના ખર્ચમાં."]),
  "/purchases": about(
    ["Supplier, items, quantity and rate.", "What is ordered, what has arrived and what is still to come.", "Receiving goods raises stock and makes the supplier's bill together.", "When stock is low or a big order needs material.", "Stock, the supplier's bill and dues."],
    ["સપ્લાયર, વસ્તુ, સંખ્યા અને ભાવ.", "શું મંગાવ્યું, શું આવ્યું અને શું આવવાનું બાકી છે.", "માલ લેતાં સ્ટોક વધે અને સપ્લાયરનું બિલ સાથે બને.", "સ્ટોક ઓછો હોય કે મોટા ઓર્ડર માટે માલ જોઈએ ત્યારે.", "સ્ટોક, સપ્લાયરના બિલ અને ચૂકવવાની રકમમાં."]),
  "/warehouses": about(
    ["Godown name and address.", "Where your material is kept.", "You find material without searching every room.", "Once at the start, and when you add a new store room.", "You choose the godown in purchases and stock movements."],
    ["ગોડાઉનનું નામ અને સરનામું.", "તમારો માલ ક્યાં રાખ્યો છે.", "માલ શોધવા બધે ફરવું ન પડે.", "શરૂઆતમાં એક વાર, અને નવો સ્ટોર રૂમ ઉમેરો ત્યારે.", "ખરીદી અને સ્ટોક હેરફેરમાં ગોડાઉન પસંદ થાય છે."]),
  "/invoices": about(
    ["Customer, work, quantity, rate and tax. From an order, these fill themselves.", "A GST bill in PDF, and how much is paid and pending.", "Correct tax, and every bill is counted in dues and profit.", "After the goods are delivered.", "Dues, payments, GST report and profit."],
    ["ગ્રાહક, કામ, સંખ્યા, ભાવ અને ટેક્સ. ઓર્ડર પરથી બનાવો તો પોતે ભરાય.", "PDF માં GST બિલ, અને કેટલા મળ્યા તથા કેટલા બાકી.", "ટેક્સ સાચો ગણાય, અને દરેક બિલ ઉઘરાણી અને નફામાં ગણાય.", "માલ પહોંચાડ્યા પછી.", "ઉઘરાણી, પેમેન્ટ, GST રિપોર્ટ અને નફામાં."]),
  "/bills": about(
    ["Mostly nothing. Bills come from received goods and work. You record the payment.", "Whom you have to pay, how much and by when.", "You pay on time and never pay the same bill twice.", "When goods or job work are received, and on payment day.", "Dues, payments and accounts."],
    ["મોટે ભાગે કંઈ નહીં. માલ કે કામ મળે તેમાંથી બિલ બને. તમે પેમેન્ટ લખો.", "કોને, કેટલા અને ક્યાં સુધીમાં ચૂકવવાના.", "સમયસર ચૂકવાય અને એક બિલ બે વાર ન ચૂકવાય.", "માલ કે જોબ વર્ક મળે ત્યારે, અને ચૂકવવાના દિવસે.", "ચૂકવવાની રકમ, પેમેન્ટ અને હિસાબમાં."]),
  "/payments": about(
    ["Received or paid, party, amount and cash, UPI, bank, cheque or card.", "Each party's pending amount, and your cash and bank balance.", "The accounts stay right without a separate khata book.", "On the same day money comes in or goes out.", "The bill's balance, party balance, cash and bank."],
    ["મળ્યા કે ચૂકવ્યા, પાર્ટી, રકમ અને રોકડ, UPI, બેંક, ચેક કે કાર્ડ.", "દરેક પાર્ટીની બાકી રકમ, અને તમારું રોકડ તથા બેંક બેલેન્સ.", "અલગ ખાતાવહી વગર હિસાબ સાચો રહે.", "પૈસા આવે કે જાય તે જ દિવસે.", "બિલની બાકી, પાર્ટીની બાકી, રોકડ અને બેંકમાં."]),
  "/dues": about(
    ["Nothing. It comes from your bills and payments.", "Who owes you, whom you owe, and how old each amount is.", "Old money is collected sooner.", "Every week, to follow up old money.", "The reminder is a message you copy and send yourself."],
    ["કંઈ નહીં. બિલ અને પેમેન્ટમાંથી પોતે બને.", "કોની પાસે લેવાના, કોને આપવાના, અને કેટલા જૂના.", "જૂના પૈસા વહેલા ઉઘરાવી શકાય.", "દર અઠવાડિયે, જૂની ઉઘરાણી માટે.", "યાદીનો મેસેજ તમે કોપી કરીને જાતે મોકલો."]),
  "/expenses": about(
    ["Type, category, amount and where it was paid from.", "Where the money goes each month.", "Profit is shown after all costs, and waste is noticed.", "When you spend money.", "Cash or bank balance, and profit and loss."],
    ["પ્રકાર, વર્ગ, રકમ અને પૈસા ક્યાંથી આપ્યા.", "દર મહિને પૈસા ક્યાં ખર્ચાય છે.", "બધા ખર્ચ પછીનો નફો દેખાય, અને ખોટો ખર્ચ પકડાય.", "પૈસા ખર્ચો ત્યારે.", "રોકડ કે બેંક બેલેન્સ, અને નફા-નુકસાનમાં."]),
  "/loans": about(
    ["Lender, amount, interest, months and start date.", "The EMI, the next date and how much loan is left.", "No EMI is missed.", "When you take a loan, and on each EMI date.", "Accounts, cash or bank balance and the loan report."],
    ["કોની પાસેથી, રકમ, વ્યાજ, મહિના અને શરૂ તારીખ.", "હપ્તો, આગળની તારીખ અને કેટલી લોન બાકી.", "કોઈ હપ્તો ચુકાય નહીં.", "લોન લો ત્યારે, અને દરેક હપ્તાની તારીખે.", "હિસાબ, રોકડ કે બેંક બેલેન્સ અને લોન રિપોર્ટમાં."]),
  "/accounts": about(
    ["Only transfers and corrections. The rest comes from bills, payments and expenses.", "Cash and bank balance, day book and profit or loss.", "You know if you earned or lost, without waiting for year end.", "At the end of the day and the month.", "It collects invoices, payments, expenses, salary and loans."],
    ["ફક્ત ટ્રાન્સફર અને સુધારા. બાકીનું બિલ, પેમેન્ટ અને ખર્ચમાંથી આવે.", "રોકડ અને બેંક બેલેન્સ, રોજમેળ અને નફો-નુકસાન.", "વર્ષ પૂરું થવાની રાહ વગર કમાણી કે નુકસાન ખબર પડે.", "દિવસ અને મહિનાના અંતે.", "બિલ, પેમેન્ટ, ખર્ચ, પગાર અને લોન અહીં ભેગા થાય છે."]),
  "/employees": about(
    ["Name, phone, pay type and rate, shift, usual machine and documents.", "Each karigar's machine, pieces and stitches made, pieces per hour, salary and advances.", "You know who works well, and pay and incentive are fair.", "When a karigar joins, leaves or their pay changes.", "You choose the karigar in machines, production, attendance, advances and salary."],
    ["નામ, ફોન, પગારનો પ્રકાર અને દર, શિફ્ટ, મશીન અને દસ્તાવેજ.", "દરેક કારીગરનું મશીન, કાઢેલા પીસ અને ટાંકા, કલાક દીઠ પીસ, પગાર અને ઉપાડ.", "કોણ સારું કામ કરે છે તે ખબર પડે, અને પગાર તથા ઇન્સેન્ટિવ સાચો મળે.", "કારીગર જોડાય, છોડે કે પગાર બદલાય ત્યારે.", "મશીન, પ્રોડક્શન, હાજરી, ઉપાડ અને પગારમાં કારીગર પસંદ થાય છે."]),
  "/attendance": about(
    ["Present, absent or half-day, and overtime hours.", "Days worked by each karigar in the month.", "Salary is worked out from real days, so there is no dispute.", "Every day, at the start of the shift.", "Salary uses these days and overtime hours."],
    ["હાજર, ગેરહાજર કે અડધો દિવસ, અને ઓવરટાઇમના કલાક.", "મહિનામાં દરેક કારીગરે કેટલા દિવસ કામ કર્યું.", "સાચા દિવસ પરથી પગાર ગણાય, એટલે તકરાર ન થાય.", "રોજ, શિફ્ટની શરૂઆતમાં.", "પગાર આ દિવસ અને ઓવરટાઇમ પરથી ગણાય છે."]),
  "/leave": about(
    ["Karigar, dates, type of leave and reason.", "Who has asked for leave and what was approved.", "You can plan the machines before the karigar is away.", "When a karigar asks for leave.", "The request waits here until it is approved or rejected."],
    ["કારીગર, તારીખ, રજાનો પ્રકાર અને કારણ.", "કોણે રજા માગી અને કઈ મંજૂર થઈ.", "કારીગર રજા પર જાય તે પહેલા મશીનનું આયોજન થઈ શકે.", "કારીગર રજા માગે ત્યારે.", "મંજૂર કે નામંજૂર થાય ત્યાં સુધી અરજી અહીં રહે છે."]),
  "/advances": about(
    ["Karigar, amount, date and where it was paid from.", "How much was given, how much is recovered and how much is left.", "No advance is forgotten at salary time.", "When a karigar takes money before salary day.", "Cash or bank balance, and it is cut in Salaries."],
    ["કારીગર, રકમ, તારીખ અને પૈસા ક્યાંથી આપ્યા.", "કેટલો ઉપાડ આપ્યો, કેટલો કપાયો અને કેટલો બાકી.", "પગાર વખતે કોઈ ઉપાડ ભુલાય નહીં.", "કારીગર પગાર પહેલા પૈસા લે ત્યારે.", "રોકડ કે બેંક બેલેન્સમાં, અને પગારમાંથી કપાય છે."]),
  "/payroll": about(
    ["The month, and any bonus or deduction. Attendance and production are taken by themselves.", "Each karigar's basic pay, overtime, incentive, advance cut, net pay and payslip.", "Salary is ready in minutes, and the working can be shown to the karigar.", "Once at the end of each month.", "Payslip, accounts, and the karigar's page."],
    ["મહિનો, અને બોનસ કે કપાત. હાજરી અને પ્રોડક્શન પોતે લેવાય.", "દરેક કારીગરનો પગાર, ઓવરટાઇમ, ઇન્સેન્ટિવ, ઉપાડ કપાત, હાથમાં મળતી રકમ અને પગાર સ્લિપ.", "પગાર થોડી મિનિટમાં તૈયાર, અને કારીગરને હિસાબ બતાવી શકાય.", "દર મહિનાના અંતે એક વાર.", "પગાર સ્લિપ, હિસાબ અને કારીગર પેજમાં."]),
  "/reports": about(
    ["Only the report and the dates.", "Production, machine use, karigar productivity, profit, GST, stock and more.", "Decide from figures, and send the file to your accountant.", "At month end, or when you need figures.", "Download as Excel, PDF or CSV."],
    ["ફક્ત રિપોર્ટ અને તારીખ.", "પ્રોડક્શન, મશીનનો વપરાશ, કારીગરનું કામ, નફો, GST, સ્ટોક અને બીજું.", "આંકડા જોઈને નિર્ણય લો, અને ફાઇલ એકાઉન્ટન્ટને મોકલો.", "મહિનાના અંતે, કે આંકડા જોઈએ ત્યારે.", "Excel, PDF કે CSV માં ડાઉનલોડ થાય છે."]),
  "/activity": about(
    ["Nothing. It is recorded by itself.", "Who changed what and when, with the old and new values.", "Mistakes and wrong changes can be traced.", "When something looks wrong or changed.", "It is only for reading. Nothing here can be changed."],
    ["કંઈ નહીં. પોતે નોંધાય છે.", "કોણે શું અને ક્યારે બદલ્યું, જૂની અને નવી કિંમત સાથે.", "ભૂલ કે ખોટો ફેરફાર પકડી શકાય.", "કંઈ ખોટું કે બદલાયેલું લાગે ત્યારે.", "ફક્ત જોવા માટે છે. અહીં કંઈ બદલી શકાતું નથી."]),
  "/settings": about(
    ["Business details, users and roles, GST, shifts and lists.", "Screens, bills and permissions that match your business, and a backup file.", "Set once, and staff see only what you allow.", "At the start, and when your business details change.", "Every screen and bill follows these settings."],
    ["ધંધાની વિગત, યુઝર અને રોલ, GST, શિફ્ટ અને યાદી.", "તમારા ધંધા પ્રમાણે પેજ, બિલ અને પરવાનગી, અને બેકઅપ ફાઇલ.", "એક વાર ગોઠવો, અને સ્ટાફ તમે છૂટ આપો તેટલું જ જુએ.", "શરૂઆતમાં, અને ધંધાની વિગત બદલાય ત્યારે.", "દરેક પેજ અને બિલ આ સેટિંગ પ્રમાણે ચાલે છે."]),
};
