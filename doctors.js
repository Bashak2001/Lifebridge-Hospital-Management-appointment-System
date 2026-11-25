
document.addEventListener("DOMContentLoaded", async function () {

    const doctorContainer = document.getElementById("doctor-container");

    try {
        const response = await fetch("/api/public/doctors");

        if (!response.ok) {
            throw new Error("Failed to load doctors");
        }

        const doctors = await response.json();

        doctorContainer.innerHTML = "";

        if (doctors.length === 0) {
            doctorContainer.textContent = "No doctors available.";
            return;
        }

        const doctorPhotos = {
            "sudipa basak": "doctor-female.jpg",
            "dr. sudipto banik": "doctor-male.jpg",
            "dr . abir": "doctor-abir.jpg",
            "dr. sudipto basak": "doctor-sudipto-basak.jpg"
        };

        doctors.forEach(function (doctor) {

            const card = document.createElement("div");
            card.className = "doctor-card";

            const photo = document.createElement("img");

            photo.src = doctorPhotos[doctor.name.trim().toLowerCase()]
                || "doctor-male.jpg";

            photo.alt = "Doctor";
            photo.className = "doctor-photo";

            const name = document.createElement("h3");
            name.textContent = doctor.name;

            const specialization = document.createElement("p");
            specialization.textContent =
                "Specialization: " + doctor.specialization;

            const phone = document.createElement("p");
            phone.textContent = "Phone: " + doctor.phone;

            card.appendChild(photo);
            card.appendChild(name);
            card.appendChild(specialization);
            card.appendChild(phone);

            doctorContainer.appendChild(card);
        });

    } catch (error) {

        doctorContainer.textContent = "Unable to load doctors.";

        console.error("Doctor loading error:", error);
    }
});
