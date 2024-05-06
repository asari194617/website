// かわった
document.addEventListener('DOMContentLoaded',
    function () {
        calclength();

        window.addEventListener('resize', function () {
            calclength();
        });
    }
);

function calclength() {
    var servicesObjectImage = document.getElementById("services-object-image");
    var spacer = document.getElementsByClassName("spacer");
    var servicesObject = document.getElementById("services-object");
    var servicesCard = document.getElementsByClassName("services-card");

    for (let i=0; i<spacer.length; i++) {
        spacer[i].style.height = servicesObjectImage.clientHeight + "px";
    }

    // 全体のheightを変更
    var totalHeight = 0;
    for (i=0; i<servicesCard.length; i++) {
        if (servicesCard[i].clientHeight > totalHeight) {
            totalHeight = servicesCard[i].offsetHeight;
        }
    }
    servicesObject.style.height = totalHeight + "px";
}