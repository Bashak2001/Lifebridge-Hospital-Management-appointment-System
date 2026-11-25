// Load doctors from database
async function loadPublicDoctors() {
    const doctorContainer = document.getElementById("doctor-container");
    const doctorDropdown = document.getElementById("preferred-doctor");

    try {
        const response = await fetch("/api/public/doctors");

        if (!response.ok) {
            throw new Error("Failed to load doctors");
        }

        const doctors = await response.json();

        doctorContainer.innerHTML = "";
        doctorDropdown.innerHTML =
            '<option value="">Select Preferred Doctor</option>';

        if (doctors.length === 0) {
            doctorContainer.textContent = "No doctors available.";
            return;
        }

        doctors.forEach(function (doctor) {
            // Show doctor on Homepage
            const card = document.createElement("div");
            card.className = "doctor-card";

// Doctor Photo
const photo = document.createElement("img");

const doctorPhotos = {
    "sudipa basak": "doctor-female.jpg",
    "dr. sudipto banik": "doctor-male.jpg",
    "dr . abir": "doctor-abir.jpg",
    "dr. sudipto basak": "doctor-sudipto-basak.jpg"
};

photo.src = doctorPhotos[doctor.name.trim().toLowerCase()]
    || "doctor-male.jpg";

photo.alt = "Doctor";
photo.className = "doctor-photo";

card.appendChild(photo);


            const name = document.createElement("h3");
            name.textContent = doctor.name;

            const specialization = document.createElement("p");
            specialization.textContent =
                "Specialization: " + doctor.specialization;

            const phone = document.createElement("p");
            phone.textContent = "Phone: " + doctor.phone;

            card.appendChild(name);
            card.appendChild(specialization);
            card.appendChild(phone);

            doctorContainer.appendChild(card);

            // Add doctor to appointment dropdown
            const option = document.createElement("option");
            option.value = doctor.id;
            option.textContent =
                doctor.name + " - " + doctor.specialization;

            doctorDropdown.appendChild(option);
        });

    } catch (error) {
        doctorContainer.textContent = "Unable to load doctors.";
        console.error("Doctor loading error:", error);
    }
}

// Run when Homepage loads
document.addEventListener("DOMContentLoaded", loadPublicDoctors);
// Load doctors who are on duty today
async function loadAvailableDoctors() {
    const container = document.getElementById(
        "available-doctors-container"
    );

    try {
        const response = await fetch(
            "/api/public/doctors/on-duty"
        );

        if (!response.ok) {
            throw new Error("Failed to load available doctors");
        }

        const doctors = await response.json();

        container.innerHTML = "";

        if (doctors.length === 0) {
            container.textContent =
                "No doctors are available today.";
            return;
        }

        doctors.forEach(function (doctor) {
            const card = document.createElement("div");
            card.className = "doctor-card";

            const name = document.createElement("h3");
            name.textContent = doctor.name;

            const specialization = document.createElement("p");
            specialization.textContent =
                "Specialization: " + doctor.specialization;

            const status = document.createElement("p");
            status.textContent = "Status: Available Today";

            card.appendChild(name);
            card.appendChild(specialization);
            card.appendChild(status);

            container.appendChild(card);
        });

    } catch (error) {
        container.textContent =
            "Unable to load available doctors.";

        console.error("Available doctors error:", error);
    }
}

// Run when Homepage loads
document.addEventListener(
    "DOMContentLoaded",
    loadAvailableDoctors
);
// Submit Public Appointment Request
document.getElementById("appointment-request-form").addEventListener(
    "submit",
    async function (event) {
        event.preventDefault();

        const data = {
            patient_name: document.getElementById("patient-name").value,
            patient_phone: document.getElementById("patient-phone").value,
            preferred_doctor_id: document.getElementById("preferred-doctor").value,
            preferred_date: document.getElementById("preferred-date").value
        };

        const message = document.getElementById("request-message");

        try {
            const response = await fetch("/api/public/appointment-request", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            message.textContent = result.message;

            if (response.ok) {
                document.getElementById("appointment-request-form").reset();
            }

        } catch (error) {
            message.textContent = "Unable to submit appointment request.";
            console.error("Appointment request error:", error);
        }
    }
);


// Lifebridge Hospital AI Chat Assistant - Open/Close

document.addEventListener("DOMContentLoaded", function () {

    const aiChatToggle = document.getElementById("ai-chat-toggle");
    const aiChatWindow = document.getElementById("ai-chat-window");
    const aiChatClose = document.getElementById("ai-chat-close");

    if (!aiChatToggle || !aiChatWindow || !aiChatClose) {
        console.error("AI Chat Assistant HTML elements not found!");
        return;
    }

    aiChatToggle.addEventListener("click", function () {
        aiChatWindow.style.display = "flex";
        aiChatToggle.style.display = "none";
    });

    aiChatClose.addEventListener("click", function () {
        aiChatWindow.style.display = "none";
        aiChatToggle.style.display = "block";
    });

});

// Lifebridge Hospital AI Chat Assistant - Send Message

document.addEventListener("DOMContentLoaded", function () {

    const chatForm = document.getElementById("ai-chat-form");
    const chatInput = document.getElementById("ai-chat-input");
    const chatMessages = document.getElementById("ai-chat-messages");

    if (!chatForm || !chatInput || !chatMessages) {
        console.error("AI Chat Message elements not found!");
        return;
    }

    chatForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const message = chatInput.value.trim();

        if (message === "") {
            return;
        }

        // Display visitor message
        const userMessage = document.createElement("div");
        userMessage.className = "ai-message user-message";
        userMessage.textContent = message;

        chatMessages.appendChild(userMessage);

        // Clear input
        chatInput.value = "";

        // Scroll to latest message
        chatMessages.scrollTop = chatMessages.scrollHeight;

        
// Lifebridge Hospital Free Demo Reply System

const lowerMessage = message.toLowerCase();
console.log("Visitor Message:", lowerMessage);

let reply = "Sorry, I could not understand your question. Please ask about our doctors, departments or appointments.";

if (
    /\b(hello|hi|hey)\b/.test(lowerMessage) ||
    lowerMessage.includes("হ্যালো") ||
    lowerMessage.includes("আসসালামু")
) {
    reply = "Hello! Welcome to Lifebridge Hospital. How can I help you today?";
}

else if (
    lowerMessage.includes("department") ||
    lowerMessage.includes("বিভাগ")
) {
    reply = "Lifebridge Hospital has Cardiology, General, Pediatrics, Orthopaedics, Obstetrics and Critical Care departments.";
}

else if (
    lowerMessage.includes("appointment") ||
    lowerMessage.includes("booking") ||
    lowerMessage.includes("অ্যাপয়েন্টমেন্ট") ||
    lowerMessage.includes("সিরিয়াল")
) {
    reply = "To request an appointment, please fill out the Appointment Request Form on our homepage. Our receptionist will contact you to confirm your appointment.";
}

else if (
    lowerMessage.includes("available") ||
    lowerMessage.includes("today") ||
    lowerMessage.includes("আজ")
) {
    reply = "Please check the Available Today section on our homepage to see which doctors are scheduled for duty today.";
}

else if (
    lowerMessage.includes("doctor") ||
    lowerMessage.includes("ডাক্তার")
) {
    reply = "You can find our doctors and their specializations in the Our Doctors section of our homepage.";
}
else if (
    lowerMessage.includes("contact") ||
    lowerMessage.includes("phone") ||
    lowerMessage.includes("যোগাযোগ")
) {
    reply = "Please visit the Contact section on our homepage for Lifebridge Hospital contact information.";
}
// Appointment Confirmation
else if (
    lowerMessage.includes("confirm") ||
    lowerMessage.includes("confirmation") ||
    lowerMessage.includes("নিশ্চিত")
) {
    reply = "Your appointment request will be reviewed by our receptionist. Our receptionist will call you to confirm your appointment.";
}

// Emergency Service
else if (
    lowerMessage.includes("emergency") ||
    lowerMessage.includes("জরুরি")
) {
    reply = "For a medical emergency, please visit the nearest Emergency Department or contact your local emergency service immediately. Do not wait for a chatbot reply.";
}

// Hospital Location
else if (
    lowerMessage.includes("location") ||
    lowerMessage.includes("address") ||
    lowerMessage.includes("where") ||
    lowerMessage.includes("ঠিকানা") ||
    lowerMessage.includes("কোথায়")
) {
    reply = "Lifebridge Hospital is located at Wari, Dhaka-1203, Bangladesh.";
}

// Show Typing Indicator
const typingMessage = document.createElement("div");
typingMessage.className = "ai-message bot-message";
typingMessage.textContent = "Assistant is typing...";

chatMessages.appendChild(typingMessage);

chatMessages.scrollTop = chatMessages.scrollHeight;

// Display bot reply after typing
setTimeout(function () {

    typingMessage.remove();

    const botMessage = document.createElement("div");
    botMessage.className = "ai-message bot-message";
    botMessage.textContent = reply;

    chatMessages.appendChild(botMessage);

    chatMessages.scrollTop = chatMessages.scrollHeight;

}, 1000);

    });

});