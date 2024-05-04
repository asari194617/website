isopenhb = false;

document.addEventListener('DOMContentLoaded',
    function (e) {
        isopenhb = false;
    }
);

function hb_clicked() {
    if (isopenhb) {
        document.getElementById("hb-menu-nav").classList.add("none");
        document.getElementById("hb-menu-nav").classList.remove("block");
        isopenhb = false;
    } else {
        document.getElementById("hb-menu-nav").classList.add("block");
        document.getElementById("hb-menu-nav").classList.remove("none");
        isopenhb = true;
    }
}