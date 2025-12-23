import asyncio
import websockets

async def test_connection():
    uri = "ws://127.0.0.1:8080/ws/vehicles"
    print(f"Connecting to {uri}...")
    try:
        async with websockets.connect(uri) as websocket:
            print("Connected successfully!")
            await websocket.send("Hello")
            print("Message sent.")
            # Wait for a bit
            await asyncio.sleep(1)
            print("Closing connection.")
    except Exception as e:
        print(f"Connection failed: {e}")

if __name__ == "__main__":
    asyncio.run(test_connection())
