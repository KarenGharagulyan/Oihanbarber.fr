export function showSystemPopup({ title, message, icon = 'ℹ️', type = 'info', onConfirm = null }) {
    const oldPopup = document.getElementById("system-popup");
    if (oldPopup) oldPopup.remove();

    const popup = document.createElement("div");
    popup.id = "system-popup";
    popup.className = "popup-overlay";
    
    document.body.appendChild(popup);

    const popupContent = document.createElement("div");
    popupContent.className = "popup-content";

    popupContent.style.maxWidth = "400px"; 

    const closeButton = document.createElement("button");
    closeButton.className = "close-popup";
    closeButton.innerHTML = "✕";
    
    const popupHeader = document.createElement("div");
    popupHeader.className = "popup-header";
    
    let avatarStyle = "";
    if (type === 'error') avatarStyle = "background-color: #ffebee; color: #c62828;";
    if (type === 'success') avatarStyle = "background-color: #e8f5e9; color: #2e7d32;";

    popupHeader.innerHTML = `
        <div class="client-avatar" style="${avatarStyle}">${icon}</div>
        <h3 class="popup-title">${title}</h3>
    `;

    const popupBody = document.createElement("div");
    popupBody.className = "popup-body";
    popupBody.innerHTML = `<p style="text-align: center; color: var(--text-secondary); margin: 10px 0 20px;">${message.replace(/\n/g, '<br>')}</p>`;

    const actionContainer = document.createElement("div");
    actionContainer.style.display = "flex";
    actionContainer.style.gap = "10px";
    actionContainer.style.justifyContent = "center";
    actionContainer.style.marginTop = "10px";

    function closePopupLogic() {
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => {
            if (popup.parentElement) popup.remove();
        }, 150);
    }

    function acknowledgeAndClose() {
        if (type !== 'confirm' && onConfirm && typeof onConfirm === 'function') {
            onConfirm();
        }
        closePopupLogic();
    }

    if (type === 'confirm') {
        const btnCancel = document.createElement("button");
        btnCancel.textContent = "Annuler";
        btnCancel.style.padding = "10px 20px";
        btnCancel.style.borderRadius = "8px";
        btnCancel.style.border = "1px solid var(--border-color)";
        btnCancel.style.backgroundColor = "transparent";
        btnCancel.style.cursor = "pointer";
        btnCancel.onclick = closePopupLogic; 
        actionContainer.appendChild(btnCancel);

        const btnConfirm = document.createElement("button");
        btnConfirm.textContent = "Confirmer";
        btnConfirm.style.padding = "10px 20px";
        btnConfirm.style.borderRadius = "8px";
        btnConfirm.style.border = "none";
        btnConfirm.style.backgroundColor = "#603AC4";
        btnConfirm.style.color = "#fff";
        btnConfirm.style.cursor = "pointer";
        btnConfirm.onclick = () => {
            if (onConfirm && typeof onConfirm === 'function') onConfirm();
            closePopupLogic();
        };
        actionContainer.appendChild(btnConfirm);

        closeButton.onclick = closePopupLogic;
        
        popup.addEventListener("click", (e) => {
            if (e.target === popup) closePopupLogic();
        });

    } else {
        
        const btnOk = document.createElement("button");
        btnOk.textContent = "OK";
        btnOk.style.padding = "10px 20px";
        btnOk.style.borderRadius = "8px";
        btnOk.style.border = "none";
        btnOk.style.backgroundColor = type === 'error' ? "#ff4d4f" : "#603AC4";
        btnOk.style.color = "#fff";
        btnOk.style.cursor = "pointer";
        
        btnOk.onclick = acknowledgeAndClose; 
        
        actionContainer.appendChild(btnOk);

        closeButton.onclick = acknowledgeAndClose;

        popup.addEventListener("click", (e) => {
            if (e.target === popup) acknowledgeAndClose();
        });
    }

    popupBody.appendChild(actionContainer);

    popupContent.appendChild(closeButton);
    popupContent.appendChild(popupHeader);
    popupContent.appendChild(popupBody);
    popup.appendChild(popupContent);
    
    popup.style.display = "flex";
}