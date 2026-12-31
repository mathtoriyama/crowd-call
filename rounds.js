// Original game prompts. The last field maps each board to the source survey's
// numbered entry, so the host can find the point breakdown in the linked article.
const starterRounds = [
  ["What would you grab at a breakfast buffet?", [
    ["Eggs",25],["Bacon",24],["Sausage",19],["Hash browns / potatoes",12],
    ["Fruit juice",7],["Coffee",6],["Melon",2],["Cereal",2]],56],
  ["Your dog perks up when you say what word?", [
    ["Sit",54],["Come here",11],["Walk",6],["Dinner / food",6],
    ["The dog’s name",5],["Stay",4],["Fetch",3],["Treat",2]],173],
  ["You’re halfway down the block. What did you leave at home?", [
    ["House keys",50],["Cell phone",25],["Wallet",15],["Shades",10]],72],
  ["What might you hear someone say is brewing?", [
    ["A pot of coffee",37],["Beer",28],["A cup of tea",17],["Trouble",8],["Stormy weather",5],["A secret plan",3]],77],
  ["You’re late to work again. What’s your excuse?", [
    ["Missed my alarm",52],["Heavy traffic",25],["My car broke down",17],["Feeling sick",6]],130],
  ["Which animal could you act out without making a sound?", [
    ["A monkey or ape",32],["A dog",21],["A cat",16],["A bird",14],["An elephant",4],["A kangaroo",4],["A bunny",4]],165],
  ["You’re moving seats mid-movie. What happened?", [
    ["Bad viewing angle",41],["People talking",30],["Someone tall sat down",18],["Messy chair",6],["Couple making out",4]],31],
  ["What might you pump full of air?", [
    ["Party balloon",44],["Car tire",25],["Inflatable ball",10],["Someone’s ego",7],["Dinghy",5]],6],
  ["You’re at a party. What’s your favorite part?", [
    ["Dancing",45],["Catching up",21],["Having drinks",18],["Snacking",8],["Singing",6]],144],
  ["What do you switch on to unwind after a long shift?", [
    ["A show or film",55],["Some music",31],["A mobile app",11],["The hot water",3]],19],
  ["What might a billionaire have gold-plated in the bathroom?", [
    ["The toilet",44],["Basin or tap",34],["Tub or shower",16],["The paper roll",3],["Shaving razor",2]],42],
  ["An athlete lands a huge contract. Which sport do they play?", [
    ["American football",29],["Baseball",27],["Basketball",24],["Soccer",7],["Tennis",7],["Darts",2]],57],
  ["You’ve got ten minutes before guests arrive. What gets cleaned?", [
    ["The bathroom",59],["The kitchen",18],["Floors or rugs",11],["Living area",3],["I freshen up",3]],137],
  ["What do you picture when someone mentions a vampire?", [
    ["The Twilight saga",33],["Drinking blood",29],["Cloves of garlic",9],["Flying bats",7],
    ["A cloak",7],["Count Dracula",5],["Pointy teeth",4],["Halloween night",4]],80],
  ["What do kids see as a perfectly good place to bounce?", [
    ["A bed",71],["A trampoline",20],["The sofa",5],["Raked leaves",3]],122],
  ["What would you be nervous to ride?", [
    ["A plane",44],["A motorbike",21],["A theme park coaster",16],["A boat",4],["A horse",4],["An elevator",3]],153],
  ["What do you do when you’ve got time to kill?", [
    ["Put on a show",40],["Play a video game",30],["Read",15],["Doze off",15]],75],
  ["A cowboy is missing his horse. How does he get home?", [
    ["On a mule or donkey",42],["On cattle",31],["On a motorbike",11],["In a car or pickup",8],["By rail",4],["Borrows a horse",2]],127],
  ["What job would leave you soaking wet by the end of a shift?", [
    ["Diving or swimming",50],["Pool lifeguard",27],["Fighting fires",9],["Fixing pipes",5]],69],
  ["What makes you choose a bicycle for the morning commute?", [
    ["Don’t own a car",46],["Staying fit",23],["Lower fuel costs",20],["Less pollution",7]],86],
  ["Which chore would you gladly pay someone else to do?", [
    ["Scrub the bathroom",45],["Do the dishes",25],["Vacuum",20],["Wash clothes",10]],73],
  ["You’re on a road trip. What’s stashed in the car?", [
    ["Spare cash",19],["Snacks or drinks",18],["Medical supplies",18],["A spare wheel",15],
    ["Road atlas",7],["Battery cables",7],["Change of clothes",5],["Fuel container",2],["Emergency flare",2]],95],
  ["The wind just picked up. What’s easier to do now?", [
    ["Get a kite airborne",89],["Go sailing",7],["Ride the waves",2],["Dry the washing",2]],98],
  ["Your runaway dog packed a bag. What’s missing?", [
    ["The family cat",23],["Walking gear",17],["Dinner or dish",16],["A chew bone",9],
    ["Shoes or clothing",6],["Bedding",6],["A prized toy",4],["Cash or wallet",4]],84],
  ["What kind of films are worth the price of a theater ticket?", [
    ["Action adventures",55],["Sci-fi",15],["Scary movies",11],["Nature films",3]],4],
  ["Where are you most likely to be hunting for lost keys?", [
    ["Around the house",55],["At the shops",17],["In a handbag",10],["In the car",7],["At a bar",6],["On the sand",5]],126],
  ["You’re going on vacation. What would you hate to leave behind?", [
    ["Bathroom essentials",29],["Outfits or footwear",28],["Cash or cards",20],["Prescriptions",9],["Photo gear",6]],131],
  ["What do people do while looking in a mirror?", [
    ["Clean their teeth",26],["Fix their hair",23],["Pop a blemish",19],["Try on clothes",17],["Rehearse a dance",15]],101],
  ["What could you order straight from the deep fryer?", [
    ["Fried chicken",61],["French fries",23],["Fish or shellfish",11],["Fried eggplant",2]],129],
  ["Where can you shout at the top of your lungs and fit right in?", [
    ["A public park",46],["A live show",19],["A ball game",17],["A theme park",5]],37],
  ["When does a kid have to let their parents pick the outfit?", [
    ["Someone’s wedding",26],["Easter Sunday",23],["Trick-or-treating",20],["A church service",15],["Christmas Day",4],["School portraits",4]],85],
  ["What fear do lots of people share?", [
    ["Being up high",50],["Creepy spiders",25],["Giving a speech",15],["Air travel",10]],71]
].map(([q,a,source])=>({id:'b'+source,q,a,source}));
