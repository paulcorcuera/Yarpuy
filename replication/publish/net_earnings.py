"""El visor comparte con earnings los perfiles y la ganancia de independientes."""
from earnings import earnings


def net_earnings(rows):
    chart = earnings(rows)
    chart["groups"] = ["formal", "informal"]
    return chart
