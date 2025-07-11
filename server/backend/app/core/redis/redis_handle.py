from typing import Any, Optional, List, Dict, Union, Set
from redis.asyncio import Redis
from fastapi import HTTPException
from app.my_logger import log

class RedisHandler:
    def __init__(self, redis_client: Redis):
        self.redis = redis_client

    async def set_value(self, key: str, value: str) -> dict[str, Any]:
        """Set a key-value pair in Redis
        
        Args:
            key: Redis key
            value: Value to store
            
        Returns:
            dict: Operation status and message
            
        Raises:
            HTTPException: If Redis operation fails
        """
        try:
            await self.redis.set(key, value)
            # log.info(f"Successfully set key '{key}' in Redis")
            return {"status": "success", "message": f"Key '{key}' set successfully"}
        except Exception as e:
            log.error(f"Error setting Redis key '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis operation failed: {str(e)}")

    async def get_value(self, key: str) -> dict[str, Any]:
        """Get value for a key from Redis
        
        Args:
            key: Redis key to retrieve
            
        Returns:
            dict: Key and its value
            
        Raises:
            HTTPException: If key not found or Redis operation fails
        """
        try:
            value = await self.redis.get(key)
            if value is None:
                log.warning(f"Key '{key}' not found in Redis")
                raise HTTPException(status_code=404, detail=f"Key '{key}' not found")
            # log.info(f"Successfully retrieved key '{key}' from Redis")
            return {"key": key, "value": value}
        except HTTPException:
            raise
        except Exception as e:
            log.error(f"Error getting Redis key '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis operation failed: {str(e)}")

    async def delete_value(self, key: str) -> dict[str, Any]:
        """Delete a key from Redis
        
        Args:
            key: Redis key to delete
            
        Returns:
            dict: Operation status and message
            
        Raises:
            HTTPException: If key not found or Redis operation fails
        """
        try:
            deleted = await self.redis.delete(key)
            if deleted == 0:
                log.warning(f"Key '{key}' not found in Redis for deletion")
                raise HTTPException(status_code=404, detail=f"Key '{key}' not found")
            # log.info(f"Successfully deleted key '{key}' from Redis")
            return {"status": "success", "message": f"Key '{key}' deleted successfully"}
        except HTTPException:
            raise
        except Exception as e:
            log.error(f"Error deleting Redis key '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis operation failed: {str(e)}")

    async def check_health(self) -> dict[str, Any]:
        """Check Redis connection health
        
        Returns:
            dict: Health status and message
            
        Raises:
            HTTPException: If health check fails
        """
        try:
            await self.redis.ping()
            log.info("Redis health check passed")
            return {"status": "healthy", "message": "Redis connection is working"}
        except Exception as e:
            log.error(f"Redis health check failed: {str(e)}")
            raise HTTPException(status_code=503, detail=f"Redis health check failed: {str(e)}")

    async def exists(self, key: str) -> bool:
        """Check if a key exists in Redis
        
        Args:
            key: Redis key to check
            
        Returns:
            bool: True if key exists, False otherwise
        """
        try:
            return bool(await self.redis.exists(key))
        except Exception as e:
            log.error(f"Error checking Redis key existence '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis operation failed: {str(e)}")

    async def set_with_expiry(self, key: str, value: str, expiry_seconds: int) -> dict[str, Any]:
        """Set a key-value pair with expiration time
        
        Args:
            key: Redis key
            value: Value to store
            expiry_seconds: Time in seconds until the key expires
            
        Returns:
            dict: Operation status and message
        """
        try:
            await self.redis.setex(key, expiry_seconds, value)
            # log.info(f"Successfully set key '{key}' with {expiry_seconds}s expiry in Redis")
            return {
                "status": "success",
                "message": f"Key '{key}' set successfully with {expiry_seconds}s expiry"
            }
        except Exception as e:
            log.error(f"Error setting Redis key '{key}' with expiry: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis operation failed: {str(e)}")

    # 发布订阅操作
    async def publish(self, channel: str, message: str) -> dict[str, Any]:
        """Publish a message to a channel
        
        Args:
            channel: Channel name
            message: Message to publish
            
        Returns:
            dict: Operation status and subscriber count
        """
        try:
            subscriber_count = await self.redis.publish(channel, message)
            # log.info(f"Published message to channel '{channel}', reached {subscriber_count} subscribers")
            return {
                "status": "success",
                "subscribers_reached": subscriber_count,
                "message": f"Message published to channel '{channel}'"
            }
        except Exception as e:
            log.error(f"Error publishing to channel '{channel}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis publish operation failed: {str(e)}")

    async def subscribe(self, channel: str) -> Any:
        """Subscribe to a channel
        Note: This method returns a pubsub object that needs to be managed by the caller
        
        Args:
            channel: Channel name to subscribe to
            
        Returns:
            PubSub: Redis pubsub object
        """
        try:
            pubsub = self.redis.pubsub()
            await pubsub.subscribe(channel)
            # log.info(f"Subscribed to channel '{channel}'")
            return pubsub
        except Exception as e:
            log.error(f"Error subscribing to channel '{channel}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis subscribe operation failed: {str(e)}")

    # 列表操作
    async def list_push(self, key: str, value: Union[str, List[str]], left: bool = True) -> dict[str, Any]:
        """Push value(s) to a list
        
        Args:
            key: List key
            value: Single value or list of values to push
            left: If True, push to left (head), else push to right (tail)
            
        Returns:
            dict: Operation status and list length
        """
        try:
            values = value if isinstance(value, list) else [value]
            if left:
                length = await self.redis.lpush(key, *values)
            else:
                length = await self.redis.rpush(key, *values)
            
            # log.info(f"Pushed {len(values)} value(s) to {'left' if left else 'right'} of list '{key}'")
            return {
                "status": "success",
                "list_length": length,
                "message": f"Successfully pushed {len(values)} value(s) to list '{key}'"
            }
        except Exception as e:
            log.error(f"Error pushing to list '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis list push operation failed: {str(e)}")

    async def list_pop(self, key: str, left: bool = True) -> dict[str, Any]:
        """Pop value from a list
        
        Args:
            key: List key
            left: If True, pop from left (head), else pop from right (tail)
            
        Returns:
            dict: Operation status and popped value
        """
        try:
            value = await self.redis.lpop(key) if left else await self.redis.rpop(key)
            if value is None:
                log.warning(f"List '{key}' is empty")
                raise HTTPException(status_code=404, detail=f"List '{key}' is empty")
            
            # log.info(f"Popped value from {'left' if left else 'right'} of list '{key}'")
            return {"status": "success", "value": value}
        except HTTPException:
            raise
        except Exception as e:
            log.error(f"Error popping from list '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis list pop operation failed: {str(e)}")

    async def list_range(self, key: str, start: int = 0, end: int = -1) -> dict[str, Any]:
        """Get a range of values from a list
        
        Args:
            key: List key
            start: Start index
            end: End index (-1 means until the end)
            
        Returns:
            dict: List values in the specified range
        """
        try:
            values = await self.redis.lrange(key, start, end)
            # log.info(f"Retrieved range [{start}:{end}] from list '{key}'")
            return {"values": values}
        except Exception as e:
            log.error(f"Error getting range from list '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis list range operation failed: {str(e)}")

    # 集合操作
    async def set_add(self, key: str, members: Union[str, Set[str]]) -> dict[str, Any]:
        """Add member(s) to a set
        
        Args:
            key: Set key
            members: Single member or set of members to add
            
        Returns:
            dict: Operation status and number of members added
        """
        try:
            members_set = {members} if isinstance(members, str) else set(members)
            added = await self.redis.sadd(key, *members_set)
            # log.info(f"Added {added} new member(s) to set '{key}'")
            return {
                "status": "success",
                "added_count": added,
                "message": f"Successfully added {added} new member(s) to set '{key}'"
            }
        except Exception as e:
            log.error(f"Error adding to set '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis set add operation failed: {str(e)}")

    async def set_members(self, key: str) -> dict[str, Any]:
        """Get all members of a set
        
        Args:
            key: Set key
            
        Returns:
            dict: Set members
        """
        try:
            members = await self.redis.smembers(key)
            # log.info(f"Retrieved all members from set '{key}'")
            return {"members": list(members)}
        except Exception as e:
            log.error(f"Error getting members from set '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis set members operation failed: {str(e)}")

    # 有序集合操作
    async def sorted_set_add(self, key: str, member: str, score: float) -> dict[str, Any]:
        """Add a member with score to a sorted set
        
        Args:
            key: Sorted set key
            member: Member to add
            score: Score for the member
            
        Returns:
            dict: Operation status
        """
        try:
            added = await self.redis.zadd(key, {member: score})
            # log.info(f"Added member to sorted set '{key}' with score {score}")
            return {
                "status": "success",
                "added": bool(added),
                "message": f"Successfully {'added' if added else 'updated'} member in sorted set '{key}'"
            }
        except Exception as e:
            log.error(f"Error adding to sorted set '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis sorted set add operation failed: {str(e)}")

    async def sorted_set_range(
        self, 
        key: str, 
        start: int = 0, 
        end: int = -1, 
        withscores: bool = False
    ) -> dict[str, Any]:
        """Get a range of members from a sorted set
        
        Args:
            key: Sorted set key
            start: Start index
            end: End index (-1 means until the end)
            withscores: If True, include scores in the result
            
        Returns:
            dict: Members (and optionally scores) in the specified range
        """
        try:
            if withscores:
                result = await self.redis.zrange(key, start, end, withscores=True)
                members_scores = {member: score for member, score in result}
                return {"members_with_scores": members_scores}
            else:
                members = await self.redis.zrange(key, start, end)
                return {"members": members}
        except Exception as e:
            log.error(f"Error getting range from sorted set '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis sorted set range operation failed: {str(e)}")

    # 哈希表操作
    async def hash_set(self, key: str, field: str, value: str) -> dict[str, Any]:
        """Set hash field to value
        
        Args:
            key: Hash key
            field: Hash field
            value: Value to set
            
        Returns:
            dict: Operation status
        """
        try:
            is_new = await self.redis.hset(key, field, value)
            # log.info(f"Set hash field '{field}' in '{key}'")
            return {
                "status": "success",
                "is_new_field": bool(is_new),
                "message": f"Successfully {'set' if is_new else 'updated'} hash field '{field}' in '{key}'"
            }
        except Exception as e:
            log.error(f"Error setting hash field '{field}' in '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis hash set operation failed: {str(e)}")

    async def hash_get(self, key: str, field: str) -> dict[str, Any]:
        """Get value of a hash field
        
        Args:
            key: Hash key
            field: Hash field
            
        Returns:
            dict: Field value
        """
        try:
            value = await self.redis.hget(key, field)
            if value is None:
                log.warning(f"Hash field '{field}' not found in '{key}'")
                raise HTTPException(status_code=404, detail=f"Hash field '{field}' not found in '{key}'")
            
            # log.info(f"Retrieved hash field '{field}' from '{key}'")
            return {"field": field, "value": value}
        except HTTPException:
            raise
        except Exception as e:
            log.error(f"Error getting hash field '{field}' from '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis hash get operation failed: {str(e)}")

    async def hash_get_all(self, key: str) -> dict[str, Any]:
        """Get all fields and values in a hash
        
        Args:
            key: Hash key
            
        Returns:
            dict: All fields and their values
        """
        try:
            values = await self.redis.hgetall(key)
            # log.info(f"Retrieved all hash fields from '{key}'")
            return {"fields": values}
        except Exception as e:
            log.error(f"Error getting all hash fields from '{key}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis hash getall operation failed: {str(e)}")

    # 事务操作
    async def transaction(self) -> Any:
        """Start a Redis transaction
        
        Returns:
            Pipeline: Redis pipeline object for transaction
        """
        try:
            return self.redis.pipeline(transaction=True)
        except Exception as e:
            log.error(f"Error creating Redis transaction: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis transaction creation failed: {str(e)}")

    # 键空间操作
    async def scan_keys(self, pattern: str = "*", count: int = 10) -> dict[str, Any]:
        """Scan keys matching a pattern
        
        Args:
            pattern: Pattern to match keys against
            count: Number of keys to return per iteration
            
        Returns:
            dict: Matching keys
        """
        try:
            keys = []
            cursor = 0
            while True:
                cursor, partial_keys = await self.redis.scan(cursor, match=pattern, count=count)
                keys.extend(partial_keys)
                if cursor == 0:
                    break
            
            # log.info(f"Scanned keys matching pattern '{pattern}'")
            return {"keys": keys}
        except Exception as e:
            log.error(f"Error scanning keys with pattern '{pattern}': {str(e)}")
            raise HTTPException(status_code=500, detail=f"Redis key scan operation failed: {str(e)}")
