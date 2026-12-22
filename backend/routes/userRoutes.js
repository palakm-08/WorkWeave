const express = require('express'); 
const router = require('express').Router();
const User = require('./models/User');
const jwt = require('jsonwebtoken');

const validateRegister = (req, res, next) => {
    const{username, user_email, user_password} = req.body;

    if(!username || !user_email || !user_password){
        return res.status(400).json({message : 'All fields are required'});
    }

    if( typeof username !== 'string' ||
        typeof user_email !=='string' ||
        typeof user_password !== 'string'
    ){
        return res.status(400).json({message : 'All the fields must be of type string'});
    }

    const cleanUsername = username.trim();
    const cleanEmail = user_email.trim();

    if(cleanUsername.length < 5 || cleanUsername.length > 30){
        return res.status(400).json({message : 'Username must be between 5 and 30 characters long'});
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if(!emailRegex.test(cleanEmail)){
        return res.status(400).json({message : 'Please provide a valid email address'});
    }

    if(user_password.length < 8){
        return res.status(400).json({message : 'Password must be at least 8 characters long'});
    }

    req.body.username = cleanUsername;
    req.body.user_email = cleanEmail;

    next();
}

const validateLogin = (req, res, next) => {
    const {user_email, user_password} = req.body;

    if(!user_email || !user_password){
        return res.status(400).json({message : 'All fields are required'});
    }

    if( typeof user_email !== 'string' || 
        typeof user_password !== 'string'
    ){
        return res.status(400).json({message : 'All the fields must be of type string'});
    }

    const cleanEmail = user_email.trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if(!emailRegex.test(cleanEmail)){
        return res.status(400).json({message : 'Please provide a valid email address'});
    }
    req.body.user_email = cleanEmail;

    next();
}


router.post('/register', validateRegister, async(req, res) => {
    try{
        const  {username, user_email, user_password} = req.body;

        const existingUser = await User.findOne({
            $or : [
                {username : username},
                {user_email : user_email}
            ]
        });

        if(existingUser){
            return res.status(409).json({message : 'Username or email already exists'});
        }

        const newUser = new User({
            username,
            user_email,
            user_password
        })

        await newUser.save();

        return res.status(201).json({
            message : 'User registered successfully',
            user : {
                id : newUser._id,
                username : newUser.username,
                user_email : newUser.user_email
            }
        })

     } catch(err){
        if(err.code === 11000){
            return res.status(409).json({message : 'Username or email already exists'});
        }

        return res.status(500).json({message : 'Internal server error'});
     }
})

router.post('/login', validateLogin, async(req, res) => {
    try{
        const {user_email, user_password} = req.body;
        const user = await User.findOne({user_email : user_email}).select('+user_password');

        if(!user){
            return res.status(401).json({message : 'Invalid email or password'});
        }

        const isPasswordSame = await user.comparePassword(user_password);
        if(!isPasswordSame){
            return res.status(401).json({message : 'Invalid email or password'});
        }

        const token = jwt.sign(
            {id : user._id},
            process.env.JWT_SECRET,
            {expiresIn : process.env.JWT_EXPIRES_IN}
        )

        return res.status(200).json({
            message : 'User logged in successfully',
            token,
            user : {
                id : user._id,
                username : user.username,
                user_email : user.user_email
            }
        })
    } catch(err){
        return res.status(500).json({message : 'Internal server error'});
    }
})

module.exports = router;