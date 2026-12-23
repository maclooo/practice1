document.addEventListener("DOMContentLoaded", () => {
    const bookingDateInput = document.querySelector("#booking-date");
    const today = new Date();
    const localDate = new Date(
        today.getTime() - today.getTimezoneOffset() * 60000
    ).toISOString().split("T")[0];

    bookingDateInput.min = localDate;
    loadRooms(bookingDateInput);
});

async function loadRooms(bookingDateInput) {
    const roomList = document.querySelector("#room-list");

    try {
        const response = await fetch("/rooms");
        if (!response.ok) throw new Error("Не удалось загрузить номера.");

        const rooms = await response.json();
        roomList.innerHTML = "";

        if (rooms.length === 0) {
            roomList.textContent = "Номера пока отсутствуют.";
            return;
        }

        rooms.forEach(room => {
            const card = document.createElement("article");
            card.classList.add("room-card");

            const title = document.createElement("h3");
            title.textContent = room.roomType.name;

            const description = document.createElement("p");
            description.textContent = `Номер комнаты: ${room.number}`;

            const price = document.createElement("p");
            price.classList.add("price");
            price.textContent = `${Number(room.roomType.pricePerNight).toLocaleString("ru-RU")} ₽ / ночь`;

            const button = document.createElement("button");
            button.classList.add("button");
            button.textContent = "Добавить в корзину";

            button.addEventListener("click", async () => {
                const bookingDate = bookingDateInput.value;
                const token = sessionStorage.getItem("token");

                if (!token) {
                    alert("Для добавления номера в корзину необходимо авторизоваться.");
                    window.location.href = "login.html";
                    return;
                }

                if (!bookingDate) {
                    alert("Выберите дату бронирования.");
                    return;
                }

                try {
                    const response = await fetch("/bookings/add-room", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": `Bearer ${token}`
                        },
                        body: JSON.stringify({ roomId: room.id, bookingDate })
                    });

                    const data = await response.json();
                    if (!response.ok) throw new Error(data.error || "Не удалось добавить номер.");

                    alert(data.message);
                    window.location.href = "cart.html";
                } catch (error) {
                    alert(error.message);
                }
            });

            card.append(title, description, price, button);
            roomList.appendChild(card);
        });
    } catch (error) {
        roomList.textContent = error.message;
    }
}