from fastapi import FastAPI


def create_app(*args, **kwargs):
    return FastAPI(title='Gather — Event Ticket Booking API')


app = create_app()
