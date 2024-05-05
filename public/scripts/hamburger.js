// closeボタン実装、padding修正
isopenhb = false;

document.addEventListener('DOMContentLoaded',
    function (e) {
        isopenhb = false;
    }
);

function hb_clicked() {
    hbOpen = document.getElementById("hb-open");
    hbClose = document.getElementById("hb-close");
    hbMenuNav = document.getElementById("hb-menu-nav");

    if (isopenhb) {
        hbMenuNav.classList.add("none");
        hbMenuNav.classList.remove("block");
        hbOpen.style.display = "block";
        hbClose.style.display = "none";
        isopenhb = false;
    } else {
        hbMenuNav.classList.add("block");
        hbMenuNav.classList.remove("none");
        hbOpen.style.display = "none";
        hbClose.style.display = "block";
        isopenhb = true;
    }
}