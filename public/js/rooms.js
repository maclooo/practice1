function hotelToday() {
    return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Moscow" });
}

document.addEventListener("DOMContentLoaded", () => {
    const bookingDateInput = document.querySelector("#booking-date");
    bookingDateInput.min = hotelToday();
    const filters = document.querySelector("#room-filters");
    loadCategories(filters.elements.roomTypeId);

    filters.addEventListener("submit", event => {
        event.preventDefault();
        const params = new URLSearchParams();
        for (const [key, value] of new FormData(filters)) {
            if (value.trim()) params.set(key, value.trim());
        }
        loadRooms(bookingDateInput, params.toString());
    });

    filters.addEventListener("reset", () => loadRooms(bookingDateInput));
    loadRooms(bookingDateInput);
});

async function loadCategories(select) {
    try {
        const response = await fetch("/room-types");
        if (!response.ok) throw new Error();
        const categories = await response.json();
        for (const category of categories) {
            select.add(new Option(category.name, category.id));
        }
        select.disabled = false;
    } catch {
        document.querySelector("#filter-error").textContent =
            "Не удалось загрузить категории. Остальные фильтры доступны.";
    }
}

let currentRequest;

async function loadRooms(bookingDateInput, query = "") {
    const roomList = document.querySelector("#room-list");

    currentRequest?.abort();
    currentRequest = new AbortController();
    roomList.textContent = "Загрузка номеров...";

    try {
        const response = await fetch(query ? "/rooms?" + query : "/rooms", {
            signal: currentRequest.signal
        });
        if (!response.ok) throw new Error("Не удалось загрузить номера.");

        const rooms = await response.json();
        roomList.innerHTML = "";

        if (rooms.length === 0) {
            roomList.textContent = query ? "По этим условиям номеров нет. Измените фильтры." : "Номера пока отсутствуют.";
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

                bookingDateInput.min = hotelToday();
                if (bookingDate < bookingDateInput.min) {
                    alert("Нельзя забронировать номер на прошедшую дату.");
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
        if (error.name !== "AbortError") {
            roomList.textContent = "Не удалось загрузить номера. Попробуйте ещё раз.";
        }
    }
}
