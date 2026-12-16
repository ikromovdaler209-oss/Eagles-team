// ERROR MESSAGES
const errorMessages = {
    "All fields are required":
        "Please fill in all required fields.",
    "Invalid input length":
        "Some of the entered information is too long.",
    "Invalid phone number":
        "Please enter a valid Uzbekistan phone number.",
    "Invalid age":
        "Please enter a valid age.",
    "Invalid course":
        "Please select a valid course.",
    "Invalid request":
        "The request could not be processed.",
    "This request was already submitted recently":
        "This application has already been submitted.",
    "Too many requests. Please try again later.":
        "Too many attempts. Please try again later.",
    "Failed to send message":
        "We couldn't send your application. Please try again later.",
    "Server error":
        "A server error occurred. Please try again later.",
    "Internal server error":
        "Something went wrong. Please try again later.",
    "Request is too large":
        "The submitted information is too large.",
    "Content-Type must be application/json":
        "Invalid request format."
};
// SEND INFORMATION
async function SendInfo(event) {
    event.preventDefault();
    if (sendButton.disabled) return;
    const name = document.getElementById("firstName").value.trim();
    const lastname = document.getElementById("lastName").value.trim();
    const age = document.getElementById("age").value.trim();
    const subject = document.getElementById("subject").value.trim();
    const number = document.getElementById("phone").value.trim();
    const status = document.getElementById("status");
    const form = document.getElementById("registerForm");
    // EMPTY FIELDS
    if (!name || !lastname || !age || !subject || !number) {
        status.dataset.state = "error";
        status.textContent =
            "✖️ " + window.eaglesTranslate("Please fill in all required fields.");
        return;
    }
    // PHONE VALIDATION
    const phoneRegex = /^\+998(?:20|33|50|77|80|87|88|90|91|92|93|94|95|97|98|99)\d{7}$/;
    if (!phoneRegex.test(number)) {
        status.dataset.state = "error";
        status.textContent =
            "✖️ " + window.eaglesTranslate("Please enter a valid Uzbekistan phone number.");
        return;
    }
    // COURSE VALIDATION
    const allowedCourses = [
        "IELTS",
        "CEFR",
        "pre IELTS",
        "Grammar"
    ];
    const selectedCourse = subject.toLowerCase();
    const validCourse = allowedCourses.some(
        course => course.toLowerCase() === selectedCourse
    );
    if (!validCourse) {
        status.dataset.state = "error";
        status.textContent =
            "✖️ " + window.eaglesTranslate("Please select a valid course.");
        return;
    }
    sendButton.disabled = true;
    status.textContent = "";
    try {
        const response = await fetch("/send-message", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name,
                lastname,
                age,
                subject,
                website: form.elements.website.value,
                number
            })
        });
        const data = await response.json();
        // SUCCESS
        if (data.ok) {
            status.dataset.state = "success";
            status.textContent =
                "☑️ " + window.eaglesTranslate("Your information has been successfully sent.");
            form.reset();
            return;
        }
        // SERVER ERROR
        const message =
            errorMessages[data.error] ||
            "Something went wrong. Please try again.";
        status.dataset.state = "error";
        status.textContent =
            `✖️ ${window.eaglesTranslate(message)}`;
    } catch (error) {
        console.error(error);
        status.dataset.state = "error";
        status.textContent =
            "✖️ " + window.eaglesTranslate("Connection error. Please check your internet connection and try again.");
    } finally {
        sendButton.disabled = false;
    }
}
// SEND BUTTON
const sendButton = document.getElementById("sendButton");
if (sendButton) {
    sendButton.form.addEventListener("submit", SendInfo);
}
let senddd = document.getElementById("btn10")
if (senddd) {
    senddd.addEventListener("click", Press);
}
(function () {
    var box = document.getElementById('box10');
    var btn = document.getElementById('btn10');
    if (btn && box) {
        btn.addEventListener('click', function () {
            box.classList.remove('spin');
            void box.offsetWidth;
            box.classList.add('spin');
        });
    }
})();
// Keep the original exam prompt visible alongside the learner's translation.
function showPrompt(box, question, cuePoints = null) {
    const original = document.createElement("span");
    original.lang = "en";
    original.textContent = question;
    box.replaceChildren(original);
    const column = ["ru", "uz"].indexOf(document.documentElement.lang);
    if (column >= 0) {
        const translation = document.createElement("span");
        translation.className = "prompt-translation";
        const translated = window.eaglesPrompts?.[question]?.[column];
        if (translated) {
            translation.textContent = translated;
            box.append(translation);
        }
    }
    box.classList.toggle("is-part2-cue", Array.isArray(cuePoints));
    if (Array.isArray(cuePoints)) {
        const cueTitle = document.createElement("strong");
        cueTitle.className = "part2-cue-title";
        cueTitle.lang = "en";
        cueTitle.textContent = "You should say:";
        const list = document.createElement("ul");
        list.className = "part2-cue-list";
        list.lang = "en";
        for (const point of cuePoints) {
            const item = document.createElement("li");
            item.textContent = point;
            list.append(item);
        }
        box.append(cueTitle, list);
    }

}
//Speaking
let radio1 = document.getElementById("radio1")
let radio2 = document.getElementById("radio2")
let radio3 = document.getElementById("radio3")

let questions1 = ["What do you usually do in your free time?", "Do you like taking photos?", "What kind of music do you usually listen to?", "Do you often use public transportation?", "What is your favorite time of the day?", "Do you enjoy cooking?",
            "How often do you watch movies?", "Do you prefer studying in the morning or evening?", "What kind of weather do you like?", "Do you like visiting new places?",
            "How often do you use your phone?", "Do you enjoy reading books?", "What is your favorite season?",
            "Do you like shopping?", "How often do you meet your friends?", "Do you prefer living in a big city or a small town?", 
            "What do you usually have for breakfast?", "Do you like learning new languages?", "What kind of clothes do you usually wear?",
            "Do you prefer spending time alone or with other people?", "Do you like spending time outdoors?", "How often do you use social media?", 
            "Do you enjoy going for walks?", "What is your favorite food?", "Do you usually eat at home or in restaurants?",
            "Do you like your hometown?", "How often do you travel?", "Do you prefer hot or cold drinks?", "What do you usually do at weekends?",
            "Do you like animals?", "Do you have a favorite sport?", "How often do you exercise?", "Do you enjoy going to the cinema?", 
            "What kind of TV programs do you like?", "Do you like wearing watches?", "How often do you buy new clothes?",
            "Do you prefer tea or coffee?", "Is there a place you would like to visit?", "Do you enjoy studying English?",
            "What do you usually do when you feel bored?", "Do you work or are you a student?", "What work do you do? / What subjects are you studying?", "Why did you choose that job?", 
            "Why did you choose to study that subject?", "Do you like your job?", "Is there anything you dislike about your job?", 
            "What do you like about your studies?", "What do you dislike about your studies?", "What was your dream job when you were young?",
            "Have you changed your mind on your dream job?", "Please describe your hometown a little.", "What is your town well-known for?", "Do you like your hometown?", 
            "The place where you live is a big city or a small place?", "How long have you been living there?", "Do you think you will continue living there for a long time?", "Would you like to live in the countryside in the future?", 
            "Have you ever lived in the countryside?", "Do you ever spend time in the countryside?", "What is the difference between living in the countryside and the city?", 
            "What do people living in the countryside like to do?", "What do you like to do in the countryside?", "How has your town changed over the last 20 years?", "What colour would you choose to paint the walls of your room?", 
            "What colour would you never use in your home?", "Can you describe the place where you live?", "What kind of housing accommodation do you live in?", "What do you like about your flat?", 
            "Which room does your family spend most of the time in?", "What can you see from the windows where you live?", "Do you prefer living in a house or a flat?", "What would you like to change in your flat?", 
            "What do you dislike about your flat?", "Would you like to be a teacher?", "Do you think you could be a teacher?", "Did (Do) you have a favourite teacher?", "How does this teacher help you?", 
            "How has your favourite teacher helped you?", "Do you think you spend too much time on social media?", "What do people often do on social media?", "What was your dream when you were a child?", 
            "Are you the kind of person who sticks to dreams?", "Do you think you are an ambitious person?", "Are you an ambitious person?", "What is your dream job?", 
            "Would you use mirrors to decorate your room?", "Do you usually take a mirror with you?", "How often do you use a mirror?", "Have you ever bought a mirror?", "Do you use a mirror before buying clothing?", 
            "What functions does a mirror have?", "Do you think a mirror is a good decoration?", "Do you prefer sad or happy music?", "Does happy music make you feel more excited?", "How do you keep things tidy?", 
            "Would you say you are a tidy person?", "Do you like to keep things tidy?", "Do you think it is possible for people to be tidy all the time?", "Did you use to keep your room tidy as a child?", 
            "What kinds of websites do you often visit?", "What kinds of websites are popular in your country?", "What is your favourite website?", "Are there any changes to the websites you often visit?", 
            "Do you like to wear watches?", "Do you think a watch is important for you?", "Have you ever received a watch as a gift?", "Why do people like expensive watches?", "Do you like shopping?",
            "How often do you go shopping?", "Do you compare prices when you shop?", "Is it difficult for you to make choices when you shop?", "What type of car do you like?", "What colour car would you choose to buy?",
            "Do you think car colours are important?", "What do you usually do when there's a traffic jam?", "Do you prefer to be a driver or a passenger?", "Do you like to go to parks?", 
            "When was the last time you went to the park?", "Do people in your country often go to parks?", "Do you like science?", "Did you like science classes when you were young?", "Do you want to travel in the outer space?",
            "What would you do if you had an opportunity to travel outer space?", "Do you think it's necessary to see other planets?", "Are you interested in films about outer space and stars?", "Do you like science fiction movies?", 
            "Have you ever taken a course about stars?", "Is it important to study stars?", "Do you want to know more about outer space?", "Do you use headphones?", "In what situations would you use headphones?", "What type of headphones do you use?", 
            "In what situations would you NOT use headphones?", "Do you think singing can bring happiness to people?", "Do you like modern art or traditional art?", "Do you like art?", "Have you ever visited an art gallery?", 
            "Do you think it would be interesting for you to be an artist?", "Do you usually wear T-shirts?", "Do you like wearing T-shirts?", "Do you like T-shirts with pictures and prints?", "What colour clothes do you like to wear?",
            "What are the differences between men and women's preference in colour?", "What kind of clothes do you like to wear?", "What kind of clothes do you never wear?", "Do you wear the same style of clothes on weekdays and weekends?", 
            "Are you good at telling jokes?", "Do your friends like to tell jokes?", "Do you like to watch comedies?", "What is your morning routine?", "Do you spend your mornings doing the same things on both weekends and weekdays?", 
            "Is breakfast important?", "Do you like to get up early?", "Do you like the morning or the evening?", "What do you usually do in the evening?", "Do you think history is important?", "Do you like to learn about history?",
            "Do you think the internet is a good place to learn about history?", "Do you prefer living in an old building or a modern house?", "Should old buildings be preserved?", "Are there any old buildings you want to see in the future?", 
            "What aspect of culture do old buildings reflect?", "How do old buildings affect the appearance of a place?", "What kinds of movies do you like best?", "How often do you go to a cinema to watch a movie?", "Did you usually go to the cinema when you were a kid?", 
            "What was the first film that you watched?", "Do you like to watch movies alone or with your friends?", "Do you like to go to the cinema with your friends?", "Do you prefer foreign films or films made in your country?", "Why do people write letters?"]
let questions2 = ["Describe your favorite season of the year.", "Describe a public place that you think needs improvements.", "Describe a city or country you want to live the most in the future.",
            "Describe something you learned in a place/from a person.", "Describe an occasion where you received a good service from a company or shop.",
            "Describe a toy that you received when you were a child", "Describe a famous person that you are interested in",
            "Describe an interesting event in your school.", "Describe an interesting event in your school.", "Describe a situation where you have to be polite",
            "Describe a visitor in your home.", "Describe a place in your city you want to go to.", "Describe an important river/lake in your country.",
            "Describe a person you know.", "Describe an impressive story you heard from other people.", "Describe a recent development in your city.",
            "Describe an unforgettable dinner", "Describe a historical era you are interested in.", "Describe a special day out (A day out which does not cost too much).",
            "Describe a sports person you admire", "Describe an experience where you were late for an event.", "Describe a piece of technology you like using except computers", 
            "Describe something special that you saved money to buy.", "Describe a holiday you would like to take in the future.", "Describe someone who is a good parent.",
            "Describe a rule at your school that you agree or disagree with.", "Describe a rule at your school that you agree or disagree with.", "Describe an achievement that you are proud of.",
            "Describe a car journey you went on.", "Describe something you bought recently that made you happy.", "Describe a dream house or apartment you want to live in.", 
            "Describe an activity you do to keep fit.", "Describe a difficult decision that you once made.", "Describe a garden/park you have visited.", 
            "Describe an occasion when you helped a person", "Describe a traditional product in your country", "Describe a piece of furniture you like. (in your home)",
            "Describe an important letter you received", "Describe an exciting book you have read.", "Describe something you enjoy doing with an old person in your family.", 
            "Describe a situation when you had to be polite.", "Describe a time when someone visited your home.", "Describe an unusual dinner that you had.", 
            "Describe an important event that you celebrated.", "Describe an important skill which cannot be learned at school", "Describe a new friend you've made recently.", "Describe a polite person you met.", 
            "Describe a family member who has had an important influence on you", "Describe an invention that changed people's lives.", "Describe your favourite piece of clothing.", "Describe a city or town you have been to.", 
            "Describe a place you visited.", "Describe a café you like or dislike", "Describe a lesson that you enjoyed.", "Describe a leisure activity near or on the sea.", "Describe a TV program you enjoy.", 
            "Describe a service from a company or shop.", "Describe an interesting conversation you had with someone", "Describe a change in your life.", "Describe a time when you worked in a team.", "Describe a piece of good news you heard.", 
            "Describe a trip you took by bike.", "Describe a decision that you disagreed with.", "Describe an enjoyable experience you had in the countryside", "Describe a type of weather you like.", "Describe an interesting talk or speech you heard.",
            "Describe an experience when you spent time with a child", "Describe a piece of artwork that you have seen before", "Describe a useful website that you often visit.", "Describe one of your best friends.", 
            "Describe a street you know well.", "Describe a time when you saw an interesting animal", "Describe a famous person that you are interested in.", "Describe an interesting neighbour you know.", "Describe a family member that made you proud.",
            "Describe two people from the same family.", "Describe an important plant in your country.", "Describe a foreign food you would like to try.", "Describe a crowded place.", "Describe a popular place.", 
            "Describe a newly-opened shop.", "Describe a place where you want to work.", "Describe a time that you arrived early.", "Describe an interesting event.", "Describe a special trip in the near future", 
            "Describe a kind of music or a song.", "Describe a time when you were not allowed to use your sell phone.", "Describe a TV series you enjoy watching.", "Describe an interesting advertisement.", 
            "Describe someone you admire who is much older than you.", "Describe a person who has apologized to you.", "Describe a dinner you enjoyed with your friends.", "Describe a time when you had to work hard to achieve a goal.", 
            "Describe a holiday or vacation you have been on.", "Describe a happy family event that you remember well.", "Describe a long journey you travelled by car.", "Describe a short trip that was special to you.", 
            "Describe an environment law.", "Describe a recent happy event.", "Describe a long walk you had.", "Describe a situation when someone made noise.", "Describe a difficult choice that you made.", 
            "Describe what you would do if you were given a day off.", "Describe an ideal house.", "Describe a book you liked to read in your childhood.", "Describe a success in your life.", "Describe a time when you were looking at the sky.",
            "Describe an article you read about healthy life.", "Describe a new skill you would like to learn.", "Describe one activity stopped by the weather.", "Describe a person who gave a clever solution to a problem.", "Describe a time when you had a problem with a piece of epuipment.",
            "Describe an outdoor meal or picnic that you had.", "Describe an important stage of your life.", "Describe a project or a piece of work you did together with someone.", "Describe an occasion that someone or something made noise.", 
            "Describe something you do to keep healthy.", "Describe what you would do if you had a day off.", "Talk about something that makes you excited.", "Describe an experience that you had when you left home", 
            "Describe a positive change that you made to your life.", "Describe a person you know who is beautiful or handsome.", "Describe an old friend you enjoy talking with.", "Describe a place where people go to listen to music.", "Describe a shop that has opened in your hometown.", 
            "Describe a movie you would like to watch again.", "Describe a special cake you had.", "Describe a subject you would like to study that you never had the opportunity to study.", "Describe a situation where you have to be polite.", 
            "Describe a memorable story told by someone.", "Describe an art and craft activity you did at school.", "Describe a visitor in your home.", "Describe a historical period that you are interested in.", 
            "Describe an unusual meal you had.", "Describe your favorite season of the year.", "Describe something you learned in a place or from someone.", "Describe an interesting song you like", 
            "Describe a recent change in your life.", "Describe a person who has apologized to you.", "Describe a leader or politician who you admire.", "Describe a person who does well in work.", "Describe an adventurous person who you know.", 
            "Describe a famous athlete you know.", "Describe something you enjoy doing with an old person in your family.", "Describe an interesting person from another country.", "Describe a time when someone helped you.", 
            "Describe a shopping street you would like to go.", "Describe a city or country you most want to live in the future.", "Describe a tall building in your hometown you like or dislike."]

// IELTS Speaking Part 2 cue cards, indexed by the original question text.
// Each card has its own four topic-specific prompts; no generic fallback.
const part2CuePoints = {
    "Describe your favorite season of the year.": [
        "which season is your favourite",
        "what the weather is like in that season",
        "what activities you usually do",
        "and explain why you prefer it to other seasons"
    ],
    "Describe a public place that you think needs improvements.": [
        "where this public place is",
        "what people use it for",
        "what problems you have noticed there",
        "and explain how you would improve it"
    ],
    "Describe a city or country you want to live the most in the future.": [
        "which city or country you would choose",
        "how you first became interested in it",
        "what living there might be like",
        "and explain why you would like to move there"
    ],
    "Describe something you learned in a place/from a person.": [
        "what you learned",
        "where you were and who taught you",
        "how you learned it",
        "and explain why the experience was valuable"
    ],
    "Describe an occasion where you received a good service from a company or shop.": [
        "which company or shop provided the service",
        "when and why you visited it",
        "what the staff did for you",
        "and explain why you thought the service was good"
    ],
    "Describe a toy that you received when you were a child": [
        "what the toy was",
        "who gave it to you and when",
        "how you played with it",
        "and explain why you remember that toy"
    ],
    "Describe a famous person that you are interested in": [
        "who this famous person is",
        "how you first heard about them",
        "what they are known for",
        "and explain why they interest you"
    ],
    "Describe an interesting event in your school.": [
        "what happened at the school event",
        "when and where it took place",
        "who participated in it",
        "and explain why you found it interesting"
    ],
    "Describe a situation where you have to be polite": [
        "what the situation was",
        "who you were speaking to",
        "how you behaved politely",
        "and explain why being polite mattered"
    ],
    "Describe a visitor in your home.": [
        "who came to visit you",
        "when and why they came",
        "what you did together",
        "and explain why the visit was memorable"
    ],
    "Describe a place in your city you want to go to.": [
        "where the place is in your city",
        "what you know about it",
        "what you would do there",
        "and explain why you want to go"
    ],
    "Describe an important river/lake in your country.": [
        "which river or lake you are describing",
        "where it is located",
        "how people use or enjoy it",
        "and explain why it is important to your country"
    ],
    "Describe a person you know.": [
        "who the person is",
        "how you know them",
        "what they are like",
        "and explain why you chose to describe them"
    ],
    "Describe an impressive story you heard from other people.": [
        "who told you the story",
        "what the story was about",
        "when and where you heard it",
        "and explain why it impressed you"
    ],
    "Describe a recent development in your city.": [
        "what has recently changed in your city",
        "when the development happened",
        "how it affects local people",
        "and explain what you think about it"
    ],
    "Describe an unforgettable dinner": [
        "where and when you had the dinner",
        "who was there with you",
        "what you ate and what happened",
        "and explain why you will never forget it"
    ],
    "Describe a historical era you are interested in.": [
        "which historical era interests you",
        "what you know about life at that time",
        "how you learned about it",
        "and explain why you want to know more"
    ],
    "Describe a special day out (A day out which does not cost too much).": [
        "where you went for the day",
        "who you went with",
        "what you did without spending much money",
        "and explain why you enjoyed the outing"
    ],
    "Describe a sports person you admire": [
        "who the sportsperson is",
        "what sport they play",
        "what they have achieved",
        "and explain why you admire them"
    ],
    "Describe an experience where you were late for an event.": [
        "which event you were late for",
        "why you were delayed",
        "what happened when you arrived",
        "and explain how you felt about being late"
    ],
    "Describe a piece of technology you like using except computers": [
        "what the device is",
        "when and how you use it",
        "what features you find useful",
        "and explain why you like using it"
    ],
    "Describe something special that you saved money to buy.": [
        "what you wanted to buy",
        "how you saved the money",
        "when you finally bought it",
        "and explain why the purchase was special"
    ],
    "Describe a holiday you would like to take in the future.": [
        "where you would like to go",
        "who you would travel with",
        "what you would do there",
        "and explain why you want to take that holiday"
    ],
    "Describe someone who is a good parent.": [
        "who the parent is",
        "how you know them",
        "what they do for their children",
        "and explain why you think they are a good parent"
    ],
    "Describe a rule at your school that you agree or disagree with.": [
        "what the school rule is",
        "how the rule affects students",
        "whether you agree or disagree with it",
        "and explain the reasons for your opinion"
    ],
    "Describe an achievement that you are proud of.": [
        "what you achieved",
        "when you achieved it",
        "what you did to succeed",
        "and explain why you are proud of it"
    ],
    "Describe a car journey you went on.": [
        "where you travelled by car",
        "who travelled with you",
        "what happened along the way",
        "and explain why you remember that journey"
    ],
    "Describe something you bought recently that made you happy.": [
        "what you bought",
        "where and when you bought it",
        "how you have used it",
        "and explain why it made you happy"
    ],
    "Describe a dream house or apartment you want to live in.": [
        "where your dream home would be",
        "what it would look like",
        "which rooms or features it would have",
        "and explain why it would suit you"
    ],
    "Describe an activity you do to keep fit.": [
        "what the activity is",
        "how often you do it",
        "where or with whom you usually do it",
        "and explain how it helps you stay fit"
    ],
    "Describe a difficult decision that you once made.": [
        "what decision you had to make",
        "why it was difficult",
        "how you finally decided",
        "and explain whether you are happy with your choice"
    ],
    "Describe a garden/park you have visited.": [
        "where the garden or park is",
        "when you visited it",
        "what you saw and did there",
        "and explain what you liked about it"
    ],
    "Describe an occasion when you helped a person": [
        "who you helped",
        "what problem they had",
        "what you did to help",
        "and explain how you felt afterwards"
    ],
    "Describe a traditional product in your country": [
        "what the traditional product is",
        "where it is made in your country",
        "how people make or use it",
        "and explain why it is important to local culture"
    ],
    "Describe a piece of furniture you like. (in your home)": [
        "what the piece of furniture is",
        "where it is in your home",
        "what it looks like and how you use it",
        "and explain why you like it"
    ],
    "Describe an important letter you received": [
        "who sent the letter",
        "when you received it",
        "what it said",
        "and explain why it was important to you"
    ],
    "Describe an exciting book you have read.": [
        "what the book is called",
        "when you read it",
        "what happens in the story",
        "and explain why you found it exciting"
    ],
    "Describe something you enjoy doing with an old person in your family.": [
        "who the older relative is",
        "what you like doing together",
        "how often you spend time together",
        "and explain why you enjoy their company"
    ],
    "Describe a situation when you had to be polite.": [
        "what the situation was",
        "who was involved",
        "what you said or did to be polite",
        "and explain why politeness was important"
    ],
    "Describe a time when someone visited your home.": [
        "who came to your home",
        "when and why they visited",
        "what you did during the visit",
        "and explain why you remember it"
    ],
    "Describe an unusual dinner that you had.": [
        "when and where you had this dinner",
        "who was with you",
        "what made the food or occasion unusual",
        "and explain how you felt about the experience"
    ],
    "Describe an important event that you celebrated.": [
        "what the event was",
        "when and where you celebrated it",
        "who joined the celebration",
        "and explain why the event mattered to you"
    ],
    "Describe an important skill which cannot be learned at school": [
        "which skill you are describing",
        "where people can learn it",
        "how you developed or observed the skill",
        "and explain why school alone cannot teach it"
    ],
    "Describe a new friend you've made recently.": [
        "who your new friend is",
        "where and when you met",
        "what you have done together",
        "and explain why you became friends"
    ],
    "Describe a polite person you met.": [
        "who this polite person is",
        "where you met them",
        "how they showed good manners",
        "and explain why their behaviour impressed you"
    ],
    "Describe a family member who has had an important influence on you": [
        "who the family member is",
        "what your relationship is like",
        "how they have influenced your choices",
        "and explain why their influence matters to you"
    ],
    "Describe an invention that changed people's lives.": [
        "what the invention is",
        "when or by whom it was developed",
        "how people use it today",
        "and explain how it changed people's lives"
    ],
    "Describe your favourite piece of clothing.": [
        "what the item of clothing is",
        "when and where you got it",
        "when you like wearing it",
        "and explain why it is your favourite"
    ],
    "Describe a city or town you have been to.": [
        "which city or town you visited",
        "when and why you went there",
        "what you saw or did",
        "and explain what you thought of the place"
    ],
    "Describe a place you visited.": [
        "where the place is",
        "when you went there",
        "what you did or saw",
        "and explain why the visit was memorable"
    ],
    "Describe a café you like or dislike": [
        "where the café is",
        "when you have been there",
        "what the food and atmosphere are like",
        "and explain why you like or dislike it"
    ],
    "Describe a lesson that you enjoyed.": [
        "what the lesson was about",
        "where and when you had it",
        "what the teacher or students did",
        "and explain why you enjoyed it"
    ],
    "Describe a leisure activity near or on the sea.": [
        "what the activity is",
        "where you do it by the sea",
        "who you do it with",
        "and explain why you enjoy this activity"
    ],
    "Describe a TV program you enjoy.": [
        "what the programme is called",
        "when and where you watch it",
        "what happens on the programme",
        "and explain why you enjoy it"
    ],
    "Describe a service from a company or shop.": [
        "which shop or company provided the service",
        "what you needed help with",
        "how the service was delivered",
        "and explain whether you were satisfied"
    ],
    "Describe an interesting conversation you had with someone": [
        "who you spoke to",
        "where and when the conversation happened",
        "what you talked about",
        "and explain why you found it interesting"
    ],
    "Describe a change in your life.": [
        "what changed in your life",
        "when it happened",
        "how you adapted to it",
        "and explain how the change affected you"
    ],
    "Describe a time when you worked in a team.": [
        "what task your team had to complete",
        "who worked with you",
        "what your role was",
        "and explain what you learned from the teamwork"
    ],
    "Describe a piece of good news you heard.": [
        "what the good news was",
        "how and when you heard it",
        "who you shared it with",
        "and explain why it made you happy"
    ],
    "Describe a trip you took by bike.": [
        "where you went by bicycle",
        "who went with you",
        "what happened during the trip",
        "and explain why you remember it"
    ],
    "Describe a decision that you disagreed with.": [
        "what the decision was",
        "who made it",
        "why you disagreed with it",
        "and explain what you did or said about it"
    ],
    "Describe an enjoyable experience you had in the countryside": [
        "where in the countryside you went",
        "who you were with",
        "what you did there",
        "and explain why the experience was enjoyable"
    ],
    "Describe a type of weather you like.": [
        "what kind of weather you prefer",
        "when it usually occurs",
        "what you like doing in that weather",
        "and explain why it suits you"
    ],
    "Describe an interesting talk or speech you heard.": [
        "who gave the talk or speech",
        "where and when you heard it",
        "what the speaker discussed",
        "and explain why it interested you"
    ],
    "Describe an experience when you spent time with a child": [
        "who the child was",
        "where and when you spent time together",
        "what you did together",
        "and explain what made the experience memorable"
    ],
    "Describe a piece of artwork that you have seen before": [
        "what the artwork was",
        "where you saw it",
        "what it looked like",
        "and explain what you thought about it"
    ],
    "Describe a useful website that you often visit.": [
        "what the website is",
        "how you discovered it",
        "what you usually use it for",
        "and explain why you find it useful"
    ],
    "Describe one of your best friends.": [
        "who your friend is",
        "when and where you met",
        "what you enjoy doing together",
        "and explain why this person is a close friend"
    ],
    "Describe a street you know well.": [
        "where the street is",
        "what you can see along it",
        "how often you go there",
        "and explain why you know it so well"
    ],
    "Describe a time when you saw an interesting animal": [
        "what animal you saw",
        "where and when you saw it",
        "what it looked like or did",
        "and explain why it interested you"
    ],
    "Describe a famous person that you are interested in.": [
        "who the famous person is",
        "how you learned about them",
        "what they are famous for",
        "and explain why you are interested in them"
    ],
    "Describe an interesting neighbour you know.": [
        "who the neighbour is",
        "how long you have known them",
        "what makes them interesting",
        "and explain what you think of them"
    ],
    "Describe a family member that made you proud.": [
        "who the family member is",
        "what they did",
        "when they achieved it",
        "and explain why you felt proud of them"
    ],
    "Describe two people from the same family.": [
        "who the two family members are",
        "what their personalities are like",
        "how they are similar or different",
        "and explain why you chose these two people"
    ],
    "Describe an important plant in your country.": [
        "what the plant is",
        "where it grows in your country",
        "how people use it",
        "and explain why it is important"
    ],
    "Describe a foreign food you would like to try.": [
        "what the food is and where it comes from",
        "how you heard about it",
        "what you think it would taste like",
        "and explain why you want to try it"
    ],
    "Describe a crowded place.": [
        "where the crowded place is",
        "when you went there",
        "what the people were doing",
        "and explain how you felt in the crowd"
    ],
    "Describe a popular place.": [
        "where this popular place is",
        "who usually visits it",
        "what people do there",
        "and explain why it attracts so many visitors"
    ],
    "Describe a newly-opened shop.": [
        "where the new shop is",
        "when it opened",
        "what it sells",
        "and explain whether you would like to visit it"
    ],
    "Describe a place where you want to work.": [
        "where you would like to work",
        "what job you would do there",
        "what the working environment would be like",
        "and explain why you would choose that place"
    ],
    "Describe a time that you arrived early.": [
        "where you had to arrive early",
        "why you went there",
        "what you did while waiting",
        "and explain whether arriving early helped you"
    ],
    "Describe an interesting event.": [
        "what the event was",
        "where and when it happened",
        "who took part",
        "and explain what made it interesting"
    ],
    "Describe a special trip in the near future": [
        "where you plan to travel",
        "when you hope to go",
        "who you would travel with and what you would do",
        "and explain why the trip will be special"
    ],
    "Describe a kind of music or a song.": [
        "what the song or type of music is",
        "when you first heard it",
        "when you usually listen to it",
        "and explain why you enjoy it"
    ],
    "Describe a time when you were not allowed to use your sell phone.": [
        "when and where you could not use your phone",
        "who set the rule",
        "what you did instead",
        "and explain how you felt about the restriction"
    ],
    "Describe a TV series you enjoy watching.": [
        "what the television series is called",
        "what it is about",
        "which characters or episodes you like",
        "and explain why you keep watching it"
    ],
    "Describe an interesting advertisement.": [
        "where you saw the advertisement",
        "what product or service it promoted",
        "what made the advertisement memorable",
        "and explain whether it influenced you"
    ],
    "Describe someone you admire who is much older than you.": [
        "who the older person is",
        "how you know them",
        "what they have done in their life",
        "and explain why you admire them"
    ],
    "Describe a person who has apologized to you.": [
        "who apologised to you",
        "what had happened between you",
        "how they expressed their apology",
        "and explain whether you accepted it"
    ],
    "Describe a dinner you enjoyed with your friends.": [
        "where and when the dinner happened",
        "which friends joined you",
        "what you ate and talked about",
        "and explain why you enjoyed it"
    ],
    "Describe a time when you had to work hard to achieve a goal.": [
        "what goal you wanted to achieve",
        "why it was challenging",
        "what effort you put in",
        "and explain how you felt about the outcome"
    ],
    "Describe a holiday or vacation you have been on.": [
        "where you went on holiday",
        "when you went and who joined you",
        "what you did there",
        "and explain what you enjoyed most"
    ],
    "Describe a happy family event that you remember well.": [
        "what the family event was",
        "when and where it took place",
        "what your family did together",
        "and explain why the memory makes you happy"
    ],
    "Describe a long journey you travelled by car.": [
        "where the long car journey took you",
        "who accompanied you",
        "what happened during the journey",
        "and explain how you felt about travelling so far"
    ],
    "Describe a short trip that was special to you.": [
        "where you went on the short trip",
        "when you went",
        "what you saw or did",
        "and explain why even a short trip felt special"
    ],
    "Describe an environment law.": [
        "what the environmental law concerns",
        "where or when it was introduced",
        "how it affects people or businesses",
        "and explain whether you think it is useful"
    ],
    "Describe a recent happy event.": [
        "what the happy event was",
        "when it happened",
        "who was involved",
        "and explain why it made you happy"
    ],
    "Describe a long walk you had.": [
        "where you went for the walk",
        "who you walked with, if anyone",
        "what you saw or thought about",
        "and explain why you remember the walk"
    ],
    "Describe a situation when someone made noise.": [
        "where the noise occurred",
        "who or what was making it",
        "how you reacted",
        "and explain how the situation ended"
    ],
    "Describe a difficult choice that you made.": [
        "what the two or more choices were",
        "why choosing was difficult",
        "what you eventually decided",
        "and explain what you learned from the decision"
    ],
    "Describe what you would do if you were given a day off.": [
        "when you would like to have a day off",
        "where you would spend it",
        "what activities you would plan",
        "and explain why that would be a perfect break"
    ],
    "Describe an ideal house.": [
        "where your ideal house would be located",
        "what it would look like",
        "what facilities or rooms it would contain",
        "and explain why you would enjoy living there"
    ],
    "Describe a book you liked to read in your childhood.": [
        "what the childhood book was",
        "who introduced you to it",
        "what the story was about",
        "and explain why you liked reading it"
    ],
    "Describe a success in your life.": [
        "what success you achieved",
        "when it happened",
        "what helped you succeed",
        "and explain why it was important in your life"
    ],
    "Describe a time when you were looking at the sky.": [
        "where and when you looked at the sky",
        "what you noticed in the sky",
        "who you were with or what you were doing",
        "and explain why the moment stayed in your memory"
    ],
    "Describe an article you read about healthy life.": [
        "where you read the article",
        "what healthy-living advice it gave",
        "what you learned from it",
        "and explain whether you followed the advice"
    ],
    "Describe a new skill you would like to learn.": [
        "which skill you want to learn",
        "why you became interested in it",
        "how you would practise it",
        "and explain how it could benefit you"
    ],
    "Describe one activity stopped by the weather.": [
        "what outdoor activity you had planned",
        "what the weather was like",
        "how the weather changed your plans",
        "and explain how you felt about the interruption"
    ],
    "Describe a person who gave a clever solution to a problem.": [
        "who came up with the solution",
        "what problem needed solving",
        "what idea the person suggested",
        "and explain why you thought the solution was clever"
    ],
    "Describe a time when you had a problem with a piece of epuipment.": [
        "what piece of equipment caused the problem",
        "where and when you used it",
        "what went wrong and how you responded",
        "and explain how the problem affected you"
    ],
    "Describe an outdoor meal or picnic that you had.": [
        "where you had the picnic or meal",
        "who joined you",
        "what you ate and did outdoors",
        "and explain why you remember the experience"
    ],
    "Describe an important stage of your life.": [
        "which stage of your life you mean",
        "when it began",
        "what changes or challenges you faced",
        "and explain why that stage was important"
    ],
    "Describe a project or a piece of work you did together with someone.": [
        "what the project or task was",
        "who worked with you",
        "how you divided the work",
        "and explain what you achieved together"
    ],
    "Describe an occasion that someone or something made noise.": [
        "where and when the noise happened",
        "who or what caused it",
        "how you and others reacted",
        "and explain how you felt about the noise"
    ],
    "Describe something you do to keep healthy.": [
        "what healthy habit you follow",
        "how often you practise it",
        "how you started doing it",
        "and explain how it benefits your health"
    ],
    "Describe what you would do if you had a day off.": [
        "where you would spend your free day",
        "who you would be with",
        "what you would do from morning to evening",
        "and explain why you would enjoy it"
    ],
    "Talk about something that makes you excited.": [
        "what makes you feel excited",
        "when you experience that feeling",
        "who you share it with, if anyone",
        "and explain why it excites you"
    ],
    "Describe an experience that you had when you left home": [
        "where you were going when you left home",
        "why you had to leave",
        "what happened after you left",
        "and explain what you learned from the experience"
    ],
    "Describe a positive change that you made to your life.": [
        "what positive change you made",
        "why you decided to make it",
        "what steps you took",
        "and explain how your life improved"
    ],
    "Describe a person you know who is beautiful or handsome.": [
        "who the person is",
        "how you know them",
        "what you find attractive about their appearance or personality",
        "and explain why you remember this person"
    ],
    "Describe an old friend you enjoy talking with.": [
        "who your old friend is",
        "when you first met",
        "what you usually talk about",
        "and explain why you enjoy your conversations"
    ],
    "Describe a place where people go to listen to music.": [
        "where the music venue is",
        "what kind of music people hear there",
        "when people usually go",
        "and explain why you find the place interesting"
    ],
    "Describe a shop that has opened in your hometown.": [
        "where the shop is located",
        "what it sells",
        "how the opening affected your neighbourhood",
        "and explain whether you would shop there"
    ],
    "Describe a movie you would like to watch again.": [
        "what the movie is",
        "when you first watched it",
        "which scenes or characters you remember",
        "and explain why you want to watch it again"
    ],
    "Describe a special cake you had.": [
        "what kind of cake it was",
        "when and where you had it",
        "who made or shared it with you",
        "and explain why the cake was special"
    ],
    "Describe a subject you would like to study that you never had the opportunity to study.": [
        "what subject you want to study",
        "why you have not studied it before",
        "how you would learn it if you had the chance",
        "and explain why it interests you"
    ],
    "Describe a situation where you have to be polite.": [
        "what the situation is",
        "who you need to be polite to",
        "what language or behaviour you would use",
        "and explain why politeness is important there"
    ],
    "Describe a memorable story told by someone.": [
        "who told the story",
        "what happened in the story",
        "when and where you heard it",
        "and explain why you still remember it"
    ],
    "Describe an art and craft activity you did at school.": [
        "what you made during the art activity",
        "where and when you did it",
        "what materials you used",
        "and explain whether you enjoyed making it"
    ],
    "Describe a historical period that you are interested in.": [
        "which historical period interests you",
        "how you first learned about it",
        "what life was like in that period",
        "and explain why you want to know more"
    ],
    "Describe an unusual meal you had.": [
        "where you had the unusual meal",
        "what you ate and who was with you",
        "what made the meal different",
        "and explain how you felt about trying it"
    ],
    "Describe something you learned in a place or from someone.": [
        "what you learned",
        "who or what place helped you learn it",
        "what steps you took to learn it",
        "and explain why this lesson matters to you"
    ],
    "Describe an interesting song you like": [
        "what the song is called",
        "where or when you first heard it",
        "what you like about its sound or lyrics",
        "and explain why it interests you"
    ],
    "Describe a recent change in your life.": [
        "what changed recently in your life",
        "what caused the change",
        "how you dealt with it",
        "and explain how you feel about it now"
    ],
    "Describe a leader or politician who you admire.": [
        "who the leader or politician is",
        "how you learned about them",
        "what actions or qualities you admire",
        "and explain why you respect this person"
    ],
    "Describe a person who does well in work.": [
        "who this person is",
        "what kind of work they do",
        "what makes them effective at their job",
        "and explain what you could learn from them"
    ],
    "Describe an adventurous person who you know.": [
        "who the adventurous person is",
        "what adventurous things they do",
        "how you know them",
        "and explain why you think they enjoy taking risks"
    ],
    "Describe a famous athlete you know.": [
        "who the athlete is",
        "which sport they compete in",
        "what achievements they are known for",
        "and explain why they are famous"
    ],
    "Describe an interesting person from another country.": [
        "where the person comes from",
        "how and when you met or learned about them",
        "what makes them interesting",
        "and explain what you have learned from them"
    ],
    "Describe a time when someone helped you.": [
        "who helped you",
        "what problem you were facing",
        "what the person did for you",
        "and explain how you felt about their help"
    ],
    "Describe a shopping street you would like to go.": [
        "where the shopping street is",
        "what kinds of shops are there",
        "what you would like to buy or see",
        "and explain why you want to visit it"
    ],
    "Describe a city or country you most want to live in the future.": [
        "which city or country you hope to live in",
        "how you found out about it",
        "what you would do there",
        "and explain why you prefer it as a future home"
    ],
    "Describe a tall building in your hometown you like or dislike.": [
        "where the tall building is located",
        "what it looks like",
        "how people use it",
        "and explain why you like or dislike it"
    ]
};

let questions3 = ["Why do you think people spend so much time on social media nowadays?", "How has technology changed the way people communicate?", 
            "Do you think young people have enough free time these days?", "What are the main advantages and disadvantages of living in a big city?", "Why do some people prefer living in the countryside?",
            "How can schools encourage students to be more interested in learning?", "Do you think university education is necessary for everyone?", "How has the internet changed the way people learn new skills?",
            "Why do people choose to travel to foreign countries?", "Do you think tourism has more positive or negative effects on local communities?",
            "How have people’s eating habits changed in recent years?", "Why are some people less physically active than previous generations?",
            "What can governments do to encourage people to live healthier lifestyles?", "Do you think people today are more stressed than they were in the past?",
            "Why do people sometimes find it difficult to maintain friendships?", "How important is money when choosing a career?", 
            "Should companies allow employees to work from home more often?", "Why do some people prefer buying things online rather than in physical stores?", 
            "How do advertisements influence people’s choices?", "Do you think people’s attitudes toward the environment are changing? Why?",
            "To what extent has modern technology changed the way people form and maintain relationships?", "Should private cars be restricted in large cities even if this makes transportation less convenient for some people?",
            "Do you think the increasing use of artificial intelligence will create more opportunities than problems for future generations?", "Why do some traditional customs disappear over time, while others remain popular for generations?",
            "Should universities focus more on practical skills than theoretical knowledge? Why or why not?", "Do you think social media has changed people’s understanding of what it means to be successful?", 
            "To what extent should schools be responsible for teaching children about environmental problems?", "Why do people sometimes continue buying things they do not really need?",
            "Do you think economic development should be prioritised over environmental protection in developing countries?", "How might the way people work change over the next twenty years?", 
            "Should governments invest more money in public transportation even if taxes have to be increased?", "Why do you think some people are more willing than others to accept changes in society?",
            "Do you think having access to more information necessarily makes people better informed?", "How has globalisation affected traditional cultures, and do you think these effects will become stronger in the future?", 
            "Should historical buildings always be preserved, even when replacing them with modern buildings would be more economically beneficial?", "Why are some people attracted to lifestyles that are very different from those of previous generations?",
            "Do you think governments can effectively reduce inequality, or will there always be significant differences between social groups?", "How might people’s attitudes towards education change as technology becomes more advanced?",
            "Some people believe that travelling has become less meaningful because modern tourists can easily access information about almost any destination. To what extent do you agree?", "Why do some people prefer to travel in their own country rather than going abroad?", 
            "Some people don't like to travel abroad. Why?", "Why do people choose to travel or live abroad?", "What food do you (people in your country) eat on special occasions?", "What is the difference between special food in your country and other countries?", 
            "Why do many people like to spend a lot of money on food on special days?", "What do you think of people using their mobile phones during a meal?", "Do you think it's good to communicate when eating with your family?", 
            "More and more people are unwilling to cook. Why is this happening?", "What do you think buildings will be like in the future?", "Which do most people prefer, living in a bungalow or in a tall building?", "Why are taller and taller building being constructed nowadays?", 
            "Why do people get up early?", "Are there any situations when it's not good to arrive early?", "Is it good to arrive early in any situation?", "Why do some people stay up late at night?", "Is it easy to get up early?", 
            "Do people in your country usually obey the law?", "What are some rules that exist in schools or workplaces in your country?", "What kind of behaviour is considered good behaviour?", "How can parents teach children to obey rules?", 
            "What are the benefits of obeying rules?", "Do you think children can learn about the law outside of school?", "Do people in your country like to grow plants?", "What are the advantages of growing plants at home?", 
            "Do people like to grow vegetables in your country?", "What are the advantages of growing vegetables at home?", "How do people feel when they eat vegetables that they grew on their own?", 
            "Do old people often change plans?", "What are the common reasons when people need to change plans?", "How would you tell your friends if you had to change your plans?", "How does technology help people make plans?", "Why do parents still make plans for their children nowadays?", 
            "What food do you eat on special occasions?", "Is food now better than in the past?", "Are there any differences between the food people eat today and the food people ate in the past?", "What is the difference between watching sports events at home and at the stadium?", 
            "What are the advantages of watching sports events online?", "Why does somebody dislike to watch the Olympic Games?", "What do you need to do before you travel?", "What preparations should people make before going on holiday?", 
            "Where do people usually travel on holidays?", "Do you think it's important to do some preparation before you travel to new places?", "Do you think children sometimes have to make important decisions?", "What important decisions do young people need to make after the completion of high school?",
            "Who can children turn to for help when making a decision?", "How do people make important decisions?", "What are the advantages of advertising?", "Do you think the influence of advertising is good?", "Do you think advertisements can influence our decisions when shopping?", 
            "Do you prefer to work in a team or own your own?", "Why do some people prefer to work on their own?", "What kinds of jobs require people to work in a team?", "What qualities do you think a good team member should have?", "Why do some people open their own business?", 
            "Is it better to have your own business than work for a boss?", "What do you need to start a business?", "Do you agree that nowadays it is easier to set up a business than in the past?", "Do people in your country like to work in big companies or small companies?",
            "What challenges and difficulties do people face when they try to have a successful small business?", "What makes some companies more successful than others?", "In your country, when people visit other people in their homes, do they usually bring a gift?", 
            "What kind of houses or apartments do people prefer to buy?", "What is the difference between living in the countryside and the city?", "Do you prefer to live in the city or in the countryside?", "Why are rivers and lakes important to local people?", "How can rivers and lakes benefit local people?", 
            "What water sports are popular in your country?", "Why do people like water sports?", "Do you think having a river or lake has an impact on tourism in the city?", "Are rivers and lakes important to a country?", "Are rivers and lakes good for transport?", "Do you think rivers and lakes attract tourists?",
            "What are the difficulties of learning a new language?", "Why do people learn foreign languages?", "Do you think learning a foreign language is important?", "What can people do to learn a foreign language?", 
            "What's the best way to learn a language?", "Which is better, to study a language alone or to study it in a group?", "What are the advantages and disadvantages of learning a language?", "Some people think that technology has made it unnecessary to learn languages. What do you think?", 
            "What can teachers do to make students obey rules?", "What are some rules that exist in schools or workplaces in your country?", "What should parents do to educate children about laws?", "When people break rules, how are they punished in your country?", 
            "Do you think school rules are important?", "Are children unhappy with the school rules?", "What are the rules people should obey at work?", "What leisure activities do old and young people prefer?", "How do people spend their leisure time in your country?",
            "How does technology affect the way people spend leisure time?", "Is leisure time important for everyone?", "Do you think only old people have time for leisure?", "How can parents help children to be organized?", "What factors should people consider organising events?", 
            "Would you rather be in a car or bus in a traffic jam?", "What are good ways to manage traffic?", "Do you think highways will help reduce traffic jams?", "In what ways can we fix traffic problems?", "Will there be fewer people using cars because of improved public transportation?", 
            "Will there be fewer cars if public transport is free?", "What benefits does public transport bring to the world?", "What needs to be improved in public transport?", "Why do people set goals?", "Why is it important for teenagers to set goals?", "Why should parents encourage children to have ambitions?", 
            "When do young children start setting goals for themselves?", "How would you define success?", "In general, how do people judge or, assess the success of others?", "What does it take to become successful?", "Why is it that some people achieve success faster?", "What factors lead to success?", 
            "When do children begin to have their own ideas and opinions?", "Who do children listen to more, their parents or their teachers?", "Who are smart children likely to be influenced by?", "Do you think children will always have ideas and opinions similar to those of their parents?", 
            "Are children's opinions influenced by their parents?", "What do young people have strong opinions about?", "How can teachers help children develop their ideas and opinions?", "When do people change opinions?", "Nowadays, do people prefer to write letters or emails?", "On what particular occasion do you prefer to write letters?", 
            "Do you think traditional letters are a good way to send messages?", "What are the advantages and disadvantages of advertising?", "Do you think the influence of advertising is good?", "Many advertisers like to use sports stars' endorsements. What are the reasons?", 
            "Which one is more effective, newspaper advertising or online advertising?", "What do you think of online advertising?", "What factors should be taken into account while making advertisements?", "What can people do to fight boredom?", "Do you think young people get bored more quickly than old people?",
            "Do you think having a daily routine is boring?", "In what situations do people usually feel bored?", "Why do some people get bored faster than others?", "Some people say that it's good to feel bored sometimes. What do you think?", "Do you agree that it is impossible to feel bored in our today's world?", 
            "Do teachers play videos in class in your country?", "Why are young people so obsessed with watching short videos?", "Why do stories and movies for children always feature animals?", "What are the advantages and disadvantages of keeping a pet?", "Do you think children love animals more than old people do?",
            "Do you like to take care of animals? Why?", "How are pets now different from those in the past?", "Is it safe for animals to live in cities?", "Should schools teach children about animals?", "Do you think it is necessary to learn first aid skills?", "What are the differences between the work of a doctor and that of a nurse?", 
            "Do you think being a doctor is easy or difficult?", "Why do some children want to become doctors?", "Do you think learning biology is interesting for children?", "Do you think governments should put a large amount of money into medical research?", "Is having happy workers important for the success of a company?"]
        // Keep each prompt only once per part, without changing translation keys.
        questions1 = [...new Set(questions1)];
        questions2 = [...new Set(questions2)];
        questions3 = [...new Set(questions3)];
        let used1 = []; let used2 = []; let used3 = [];
function Press() {
if (radio1.checked) {

    if (used1.length === questions1.length) {
        used1 = [];
    }

    let random1;

    do {
        random1 = Math.floor(Math.random() * questions1.length);
    } while (used1.includes(random1));

    used1.push(random1);

    showPrompt(document.getElementById("box10"), questions1[random1]);
}

else if (radio2.checked) {

    if (used2.length === questions2.length) {
        used2 = [];
    }

    let random2;

    do {
        random2 = Math.floor(Math.random() * questions2.length);
    } while (used2.includes(random2));

    used2.push(random2);

    showPrompt(document.getElementById("box10"), questions2[random2], part2CuePoints[questions2[random2]]);
}

else if (radio3.checked) {

    if (used3.length === questions3.length) {
        used3 = [];
    }

    let random3;

    do {
        random3 = Math.floor(Math.random() * questions3.length);
    } while (used3.includes(random3));

    used3.push(random3);

    showPrompt(document.getElementById("box10"), questions3[random3]);
}
}
/* WRITING */

//Part 1

let task1 = [
    "The line graph illustrates the percentage of people who used the internet in two countries between 2010 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The table shows the number of students enrolled in four university subjects in 2015, 2020 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The bar chart compares the percentages of people in two age groups who use four different forms of transport on a daily basis. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The pie charts compare the proportions of household expenditure allocated to five categories in Country A in 2010 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The table shows the number of international tourists visiting four countries in 2010, 2015, 2020 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The line graph illustrates the percentages of students in three age groups who took online courses between 2010 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The bar chart compares the amounts of electricity generated from five different energy sources in two countries in 2025. Summarise the information by selecting and reporting the main features and make comparisons where relevant.",
    "The chart above shows the average monthly household expenditure in a city in 2010 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The table above shows the number of international tourists who visited a country from different regions between 2015 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The line graph above shows the average daily temperature in a city over a year. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The pie chars above shows the main sources of energy in a country in 2000 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The bar chart above shows the number of students enrolled in different subjects at a university in 2010 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The table above shows the results of a survey about the most popular types of holiday among people in different age groups. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The diagram above shows the process of making cheese from milk. Summarise the information by selecting and reporting the main stages, and make comparisons where relevant.",
    "The line graph above shows the number of cars sold in a country from 2010 to 2020, divided by type. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "The chart below shows information about the consumers of water in Australia in 2004. The second chart gives details of residential water use in Australia in the same year.",
    "The chart below shows the number of films produced by five countries in three years.",
    "The chart shows the percentage of household expenditure on goods and services in a country from 1995 to 2005.",
    "The chart below compares the percentages of households of different sizes in the UK in 1981 and 2001.",
    "The plan below shows a student room for two people and a student room for one person at an Australian university.",
    "The table provides information about the annual salaries in five employment sectors in Australia in 2006.",
    "The table below shows the top five methods that experts and the general public believe will help reduce global warming.",
    "The graph below shows the sales of 5 types of items in four different seasons in a US department store in 2011.",
    "The table shows the number of universities ranked in the world's top 200 in three subjects across five countries in 2011.",
    "The process of producing drinking water by solar power powdered pump and filter.",
    "The line graph shows the percentage of women aged 15–64 who were employed between 2003 and 2009.",
    "The chart below shows the aid from six developed countries to developing countries from 2008 to 2010.",
    "The table below gives information about students studying in six departments in an Australian university in 2011.",
    "The chart shows the percentage of household expenditure on goods and services in a country from 1995 to 2005.",
    "The table below shows the results of a 2008 survey on undergraduate and postgraduate students’ satisfaction with three university facilities in the UK.",
    "The chart below gives information about the growth of the urban population in certain parts of the world, including predictions for the future.",
    "The maps below show changes to the ground floor plan of a university department between 1980 and 2010.",
    "The graph below gives information about the price of bananas in four countries between 1994 and 2004.",
    "The table shows the number of employees and factories producing silk in England and Wales between 1851 and 1901.",
    "The graph below gives information about sugar production and consumption in India from 2001 to 2011."
];

//Part 1 images

let images1 = [
    "part-1/1.png",
    "part-1/2.png",
    "part-1/3.png",
    "part-1/4.png",
    "part-1/5.png",
    "part-1/6.png",
    "part-1/7.png",
    "part-1/8.png",
    "part-1/9.png",
    "part-1/10.png",
    "part-1/11.png",
    "part-1/12.png",
    "part-1/13.png",
    "part-1/14.png",
    "part-1/15.png",
    "part-1/16.png",
    "part-1/17.png",
    "part-1/18.png",
    "part-1/19.png",
    "part-1/20.png",
    "part-1/21.png",
    "part-1/22.png",
    "part-1/23.png",
    "part-1/24.png",
    "part-1/25.png",
    "part-1/26.png",
    "part-1/27.png",
    "part-1/28.png",
    "part-1/29.png",
    "part-1/30.png",
    "part-1/31.png",
    "part-1/32.png",
    "part-1/33.png",
    "part-1/34.png",
    "part-1/35.png"
];

//Part 2

let task2 = [
    "Some people believe that university education should be free for everyone. To what extent do you agree or disagree?",
    "Technology has made communication easier, but it has reduced face-to-face interaction. Discuss both views and give your opinion.",
    "Technology has made communication easier, but it has also reduced face-to-face interaction. Discuss both views and give your opinion.",
    "Individuals can do little to improve the environment; only governments and large companies can make a difference. To what extent do you agree or disagree?",
    "Prison is the most effective form of punishment for criminals. To what extent do you agree or disagree?",
    "Some people prefer working for a company, while others prefer being self-employed. Discuss both views and give your opinion.",
    "Governments should spend more money on preventing diseases rather than treating them. To what extent do you agree or disagree?",
    "Social media has a negative impact on young people's mental and social development. Do you agree or disagree?",
    "International trade and globalisation have brought more benefits than disadvantages. Discuss both views and give your opinion.",
    "Advertising encourages people to buy products they do not need. To what extent do you agree or disagree?",
    "More people are moving from rural areas to cities. What problems does this cause, and what solutions can you suggest?",
    "Many employees work longer hours than in the past. Why is this happening, and what effects does it have?",
    "Some people believe that young people should be required to do unpaid community work. To what extent do you agree or disagree?",
    "Artificial intelligence will replace many human jobs in the future. Do the advantages outweigh the disadvantages?",
    "Social media enables people to keep in touch with each other and learn about news events. Do the advantages outweigh the disadvantages?",
    "Some people think that technological development decreases crime, while others believe it actually encourages crime. Discuss both views and give your opinion.",
    "Some people say that reading newspapers and watching TV news is a waste of time because the news has no direct connection with people’s lives. To what extent do you agree or disagree?",
    "In some countries, it is difficult for family members and friends to spend enough time with elderly people to look after them. What do you think is the cause of this problem? What can we do about this problem?",
    "As transport and accommodation problems are increasing in many cities, some governments are encouraging businesses to move to rural areas.  Do you think the advantages outweigh the disadvantages?",
    "Some people think that young people should be required to receive full-time education until they are at least 18 years old. To what extent do you agree or disagree?",
    "Nowadays, more and more people want to get things done instantly (services, information, and tasks). Why is this? Do you think this is a positive or negative development?",
    "Young people are often influenced in their behaviour by others in the same age group. Some argue that peer pressure is important, while others believe that it has significant disadvantages. Do the disadvantages of peer pressure outweigh the advantages?",
    "Some people think that young people should follow the traditions of their society, while others think that young people should be free to behave as individuals. Discuss both views and give your opinion.",
    "People who decide on a career path early in their lives and stick to it are more likely to have a satisfying working life than those who change jobs frequently. To what extent do you agree or disagree?",
    "The tendency of news reporters in the media to focus more on problems and emergencies than on positive developments is harmful to individuals and society as a whole. To what extent do you agree or disagree?",
    "Competitiveness is a positive quality for people in most societies. How does competitiveness affect individuals? Is it a positive or negative trend?",
    "The best way to understand other cultures is to work for a multinational organisation. To what extent do you agree or disagree?",
    "Some students choose to work or travel after leaving school and before going to university. Many people, however, say that work experience is more useful in adult life than travelling. To what extent do you agree or disagree?",
    "Nowadays, more and more people want to get things done instantly (services, information, and tasks). Why is this? Do you think this is a positive or negative development?",
    "Some people think that instead of preventing climate change, we need to find a way to live with it. To what extent do you agree or disagree?",
    "Some people think that climate change could have a negative effect on business. Other people think that climate change could create more business opportunities. Discuss both views and give your own opinion.",
    "Some people think that adults should learn practical skills, such as computer skills, by themselves. Others believe that it is better for them to learn with a teacher in the classroom. Discuss both views and give your own opinion.",
    "Caring for children is the most important job in any society. Because of this, all mothers and fathers should be encouraged to take childcare training courses. To what extent do you agree or disagree?",
    "Some people think that schools should stop teaching students using books because students find them boring and believe that children can learn from films, TV, video games, and computers instead. To what extent do you agree or disagree?"
];


(function () {
    const boxx = document.getElementById('box11');
    const imgBox = document.getElementById('imgBox10');
    const img = document.getElementById('taskImg');
    const btnn = document.getElementById('btn11');
    const radio1 = document.getElementById('radiop1');
    const radios = document.querySelectorAll('input[name="part"]');

    if (!boxx || !imgBox || !img || !btnn || !radio1) return;

    const placeholder = imgBox.querySelector(
        '.task-image-placeholder'
    );

    let used1 = [];
    let used2 = [];

    const PLACEHOLDER_HTML =
        boxx.querySelector('.question-placeholder').outerHTML;

    function updateImageBlock() {
        imgBox.classList.toggle(
            'is-hidden',
            !radio1.checked
        );
    }

    function replaySpin(el) {
        el.classList.remove('spin');
        void el.offsetWidth;
        el.classList.add('spin');
    }

    function clearPanel() {
        boxx.innerHTML = PLACEHOLDER_HTML;

        boxx.classList.remove('spin');
        imgBox.classList.remove('spin');

        img.onload = null;
        img.onerror = null;
        img.removeAttribute('src');
        img.style.display = 'none';

        placeholder.textContent = window.eaglesTranslate('Chart / table will appear here');
        placeholder.style.display = 'block';

        updateImageBlock();
    }

    function getRandomQuestion(arr, used) {
        if (arr.length === 0) {
            return null;
        }

        if (used.length >= arr.length) {
            used.length = 0;
        }

        const available = [];

        for (let i = 0; i < arr.length; i++) {
            if (!used.includes(i)) {
                available.push(i);
            }
        }

        const randomPosition = Math.floor(
            Math.random() * available.length
        );

        const index = available[randomPosition];

        used.push(index);

        return index;
    }

    function showImage(imagePath) {
        img.onload = function () {
            img.style.display = 'block';
            placeholder.style.display = 'none';
        };

        img.onerror = function () {
            img.style.display = 'none';
            placeholder.textContent = window.eaglesTranslate('Image not found');
            placeholder.style.display = 'block';
        };

        if (!imagePath) {
            img.removeAttribute('src');
            img.style.display = 'none';

            placeholder.textContent =
                window.eaglesTranslate('No image added for this question');

            placeholder.style.display = 'block';
            return;
        }

        img.src = imagePath;
        img.alt = window.eaglesTranslate('Writing Task 1 chart or table');
    }

    btnn.addEventListener('click', function () {
        const part1 = radio1.checked;

        replaySpin(boxx);

        if (part1) {
            replaySpin(imgBox);

            const index = getRandomQuestion(task1, used1);

            if (index === null) {
                boxx.textContent = window.eaglesTranslate('Add questions to task1 first.');
                img.style.display = 'none';
                placeholder.style.display = 'block';
                return;
            }

            showPrompt(boxx, task1[index]);

            showImage(images1[index]);

        } else {
            const index = getRandomQuestion(task2, used2);

            if (index === null) {
                boxx.textContent = window.eaglesTranslate('Add questions to task2 first.');
                return;
            }

            showPrompt(boxx, task2[index]);
        }
    });

    // Один обработчик для обоих переключателей
    radios.forEach(function (radio) {
        radio.addEventListener('change', clearPanel);
    });

    updateImageBlock();
})();
