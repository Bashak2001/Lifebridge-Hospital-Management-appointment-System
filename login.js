document.getElementById("login-form").addEventListener("submit", async function (event) {
    event.preventDefault();

    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;
    const message = document.getElementById("login-message");

    try {
        const response = await fetch("/api/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username: username,
                password: password
            })
        });

        const result = await response.json();

        if (response.ok) {
            message.style.color = "green";
            message.textContent = "Login successful! Welcome " + result.user.full_name;

            setTimeout(function() {
                window.location.href = "/";
            }, 1000);
        } else {
            message.textContent = result.message;
            message.style.color = "red";
        }

    } catch (error) {
        message.textContent = "Server connection failed!";
        message.style.color = "red";
        console.error(error);
    }
});